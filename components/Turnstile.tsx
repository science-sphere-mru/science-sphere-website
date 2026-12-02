"use client";

import Script from "next/script";
import { useEffect, useImperativeHandle, useRef, useState } from "react";

// Cloudflare Turnstile: tells people from robots. Most people never see it;
// now and then it shows a small "Verify you are human" box.

type Api = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  getResponse: (id: string) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Api;
  }
}

export type TurnstileHandle = { token: () => string; reset: () => void };

export default function Turnstile({ siteKey, ref }: { siteKey: string; ref: React.Ref<TurnstileHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(() => typeof window !== "undefined" && !!window.turnstile);

  useEffect(() => {
    if (!loaded || !box.current || !window.turnstile || id.current) return;
    id.current = window.turnstile.render(box.current, { sitekey: siteKey, appearance: "interaction-only", action: "pitch" });
    return () => {
      if (id.current) window.turnstile?.remove(id.current);
      id.current = null;
    };
  }, [loaded, siteKey]);

  useImperativeHandle(ref, () => ({
    token: () => (id.current && window.turnstile?.getResponse(id.current)) || "",
    reset: () => id.current && window.turnstile?.reset(id.current),
  }));

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setLoaded(true)} />
      <div ref={box} />
    </>
  );
}
