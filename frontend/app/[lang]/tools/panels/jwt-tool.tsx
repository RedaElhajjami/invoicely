"use client";

import { useMemo, useState } from "react";

import { useFormat, useT } from "@/lib/i18n/provider";
import { decodeJwt } from "@/lib/tools/codec";

import { CodeArea, CodeOutput, Verdict } from "./shared";

// Exemple : {"alg":"HS256","typ":"JWT"} . {"sub":"1234","name":"Reda","iat":1766300000,"exp":1897836000}
const SAMPLE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0IiwibmFtZSI6IlJlZGEiLCJpYXQiOjE3NjYzMDAwMDAsImV4cCI6MTg5NzgzNjAwMH0.c2lnbmF0dXJl";

export function JwtTool() {
  const t = useT();
  const f = useFormat();
  const [token, setToken] = useState(SAMPLE);
  const [now] = useState(() => Date.now());

  const decoded = useMemo(() => {
    if (!token.trim()) return null;
    try {
      return decodeJwt(token);
    } catch {
      return "invalid" as const;
    }
  }, [token]);

  const date = (seconds: unknown) => {
    if (typeof seconds !== "number") return null;
    const iso = new Date(seconds * 1000).toISOString();
    return `${f.date(iso, "long")} ${f.date(iso, "time")}`;
  };

  return (
    <div className="space-y-4">
      <CodeArea label={t.tools.jwt.token} value={token} onChange={(e) => setToken(e.target.value)} rows={4} className="!min-h-24" />
      {decoded === "invalid" && <Verdict ok={false}>{t.tools.jwt.invalid}</Verdict>}
      {decoded && decoded !== "invalid" && (
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            {typeof decoded.payload.exp === "number" && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  decoded.payload.exp * 1000 < now ? "bg-overdue-wash text-overdue" : "bg-paid-wash text-paid"
                }`}
              >
                {decoded.payload.exp * 1000 < now
                  ? t.tools.jwt.expired(date(decoded.payload.exp)!)
                  : t.tools.jwt.expires(date(decoded.payload.exp)!)}
              </span>
            )}
            {typeof decoded.payload.iat === "number" && (
              <span className="rounded-full bg-paper px-2.5 py-0.5 font-semibold text-pencil">
                {t.tools.jwt.issued(date(decoded.payload.iat)!)}
              </span>
            )}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1fr_2fr]">
            <CodeOutput label={t.tools.jwt.header}>{JSON.stringify(decoded.header, null, 2)}</CodeOutput>
            <CodeOutput label={t.tools.jwt.payload}>{JSON.stringify(decoded.payload, null, 2)}</CodeOutput>
          </div>
        </>
      )}
      <p className="text-sm text-pencil">{t.tools.jwt.noVerify}</p>
    </div>
  );
}
