import { useState } from "react";
import { streamChatOnce, type ChatMessage } from "@/lib/chatStream";

export const useStreamingChat = () => {
  const [isStreaming, setIsStreaming] = useState(false);

  const streamChat = async ({ messages, onDelta, onDone, onError }: {
    messages: ChatMessage[];
    onDelta: (chunk: string) => void;
    onDone: () => void;
    onError: (error: string) => void;
  }) => {
    setIsStreaming(true);
    try {
      await streamChatOnce("financial-chat", messages, onDelta);
      onDone();
    } catch (error) {
      console.error("Stream error:", error);
      onError(error instanceof Error ? error.message : "Unknown error");
    } finally {
      setIsStreaming(false);
    }
  };

  return { streamChat, isStreaming };
};
