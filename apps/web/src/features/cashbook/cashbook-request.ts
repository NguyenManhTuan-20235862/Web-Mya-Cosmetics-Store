import { useRef } from 'react';

export function useCashbookRequest() {
  const keys = useRef(new Map<string,string>());
  return {
    issue(payload: object) {
      const signature = JSON.stringify(payload);
      const key = keys.current.get(signature) ?? crypto.randomUUID();
      keys.current.set(signature,key);
      return key;
    },
    finish() { keys.current.clear(); },
  };
}

export const formatVnd = (s: string) => BigInt(s).toLocaleString('vi-VN') + ' ₫';
