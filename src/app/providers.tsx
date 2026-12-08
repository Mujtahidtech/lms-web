"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useState, type ReactNode } from "react";

export function Providers({ children, locale, messages }: { children: ReactNode; locale: string; messages: Record<string, unknown> }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Cairo">{children}</NextIntlClientProvider>
    </QueryClientProvider>
  );
}
