import json
import os

import pandas as pd
import plotly.io as pio
import requests
import streamlit as st

# ---------- Page config ----------
st.set_page_config(page_title="Agente Bancario", page_icon="🏦", layout="wide")
st.title("🏦 Agente Bancario Inteligente")

# ---------- Backend URL ----------
BACKEND_URL = st.secrets["BACKEND_URL"]


# ---------- Session state init ----------
if "messages" not in st.session_state:
    st.session_state.messages = []
if "session_id" not in st.session_state:
    st.session_state.session_id = None
if "df_loaded" not in st.session_state:
    st.session_state.df_loaded = False
if "df_rows" not in st.session_state:
    st.session_state.df_rows = 0


def get_session_id() -> str:
    """Obtiene o crea una sesión en el backend."""
    if st.session_state.session_id is None:
        resp = requests.post(f"{BACKEND_URL}/sessions", timeout=10)
        resp.raise_for_status()
        st.session_state.session_id = resp.json()["session_id"]
    return st.session_state.session_id


# ---------- Paginated table helper ----------
def render_paginated_table(df: pd.DataFrame, key: str, page_size: int = 8):
    total_rows = len(df)
    if total_rows == 0:
        st.info("Sin resultados.")
        return

    total_pages = max(1, (total_rows + page_size - 1) // page_size)
    page_key = f"tbl_page_{key}"

    if page_key not in st.session_state:
        st.session_state[page_key] = 0

    st.session_state[page_key] = max(0, min(st.session_state[page_key], total_pages - 1))
    current_page = st.session_state[page_key]

    start = current_page * page_size
    end = min(start + page_size, total_rows)

    st.dataframe(df.iloc[start:end], use_container_width=True)

    col1, col2, col3 = st.columns([1, 3, 1])
    with col1:
        if st.button("◀ Anterior", key=f"prev_{key}", disabled=current_page == 0):
            st.session_state[page_key] -= 1
            st.rerun()
    with col2:
        st.caption(f"Página {current_page + 1} de {total_pages}  •  {total_rows} registros en total")
    with col3:
        if st.button("Siguiente ▶", key=f"next_{key}", disabled=current_page >= total_pages - 1):
            st.session_state[page_key] += 1
            st.rerun()


# ---------- Sidebar: file upload ----------
with st.sidebar:
    st.header("📁 Cargar datos")
    uploaded_file = st.file_uploader(
        "Sube tu archivo Excel bancario",
        type=["xlsx", "xls"],
        help="Archivo de movimientos bancarios con columnas: Fecha, Movimiento, Cargo, Abono, Saldo, etc.",
    )

    if uploaded_file is not None:
        try:
            session_id = get_session_id()
            resp = requests.post(
                f"{BACKEND_URL}/sessions/{session_id}/upload",
                files={"file": (uploaded_file.name, uploaded_file.getvalue(), "application/octet-stream")},
                timeout=30,
            )
            resp.raise_for_status()
            data = resp.json()
            st.session_state.df_loaded = True
            st.session_state.df_rows = data["rows"]
            st.success(f"Archivo cargado: {data['rows']} transacciones")
            with st.expander("Vista previa de datos"):
                st.dataframe(pd.DataFrame(data["preview"]), use_container_width=True)
        except Exception as e:
            st.error(f"Error al procesar el archivo: {e}")

    if st.session_state.df_loaded:
        st.divider()
        st.caption(f"📊 {st.session_state.df_rows} transacciones cargadas")

    st.divider()


# ---------- Chat interface ----------
for i, msg in enumerate(st.session_state.messages):
    with st.chat_message(msg["role"]):
        st.markdown(msg["content"])
        if "chart" in msg:
            fig = pio.from_json(json.dumps(msg["chart"]))
            st.plotly_chart(fig, use_container_width=True)
        if "dataframe" in msg:
            render_paginated_table(pd.DataFrame(msg["dataframe"]), key=f"hist_{i}")


# ---------- User input ----------
if prompt := st.chat_input("Pregunta sobre tus transacciones..."):
    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"):
        st.markdown(prompt)

    with st.chat_message("assistant"):
        with st.spinner("Analizando..."):
            try:
                session_id = get_session_id()
                resp = requests.post(
                    f"{BACKEND_URL}/sessions/{session_id}/chat",
                    json={"message": prompt},
                    timeout=120,
                )
                resp.raise_for_status()
                data = resp.json()

                response_text = data["response"]
                st.markdown(response_text)

                assistant_msg = {"role": "assistant", "content": response_text}

                if data.get("chart"):
                    fig = pio.from_json(json.dumps(data["chart"]))
                    st.plotly_chart(fig, use_container_width=True)
                    assistant_msg["chart"] = data["chart"]

                if data.get("table"):
                    table = data["table"]
                    result_df = pd.DataFrame(table["records"], columns=table["columns"])
                    if len(result_df) > 1:
                        live_key = f"live_{len(st.session_state.messages)}"
                        render_paginated_table(result_df, key=live_key)
                        assistant_msg["dataframe"] = table["records"]

                st.session_state.messages.append(assistant_msg)

            except requests.exceptions.ConnectionError:
                st.error(f"No se pudo conectar al backend en `{BACKEND_URL}`. Verifica que el servicio esté corriendo.")
            except Exception as e:
                st.error(f"Error al obtener respuesta: {e}")
