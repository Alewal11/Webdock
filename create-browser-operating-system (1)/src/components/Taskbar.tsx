import { useEffect, useState } from "react";

export function useNow(interval = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), interval);
    return () => window.clearInterval(t);
  }, [interval]);
  return now;
}

export interface BatteryInfo {
  level: number;
  charging: boolean;
}
export function useBattery(): BatteryInfo | null {
  const [info, setInfo] = useState<BatteryInfo | null>(null);
  useEffect(() => {
    let battery: any;
    let dead = false;
    const update = () =>
      battery &&
      !dead &&
      setInfo({ level: battery.level, charging: battery.charging });
    (navigator as any)
      .getBattery?.()
      .then((b: any) => {
        battery = b;
        update();
        b.addEventListener("levelchange", update);
        b.addEventListener("chargingchange", update);
      })
      ?.catch(() => {
        if (!dead) setInfo(null);
      });
    return () => {
      dead = true;
      if (battery) {
        battery.removeEventListener("levelchange", update);
        battery.removeEventListener("chargingchange", update);
      }
    };
  }, []);
  return info;
}

export function formatTime(d: Date, h24: boolean, seconds = false) {
  return d.toLocaleTimeString([], {
    hour: h24 ? "2-digit" : "numeric",
    minute: "2-digit",
    second: seconds ? "2-digit" : undefined,
    hour12: !h24,
  });
}
