import { useEffect, useRef } from 'react';
import type { Message, TableData } from '../types';
import { MessageBubble } from './MessageBubble';
import { LoadingBubble } from './LoadingBubble';

interface Props {
  messages: Message[];
  isLoading: boolean;
  onGenerateChart: (messageId: string, table: TableData) => Promise<void>;
}

export function MessageList({ messages, isLoading, onGenerateChart }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  return (
    <div className="messages-area">
      {messages.map((msg) => (
        <MessageBubble key={msg.id} message={msg} onGenerateChart={onGenerateChart} />
      ))}
      {isLoading && <LoadingBubble />}
      <div ref={endRef} />
    </div>
  );
}
