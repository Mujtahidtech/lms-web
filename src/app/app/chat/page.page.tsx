import { Suspense } from "react";
import { ChatPage } from "@/src/pages/chat";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ChatPage />
    </Suspense>
  );
}
