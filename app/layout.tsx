import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "精铺选品 · 泽谷业务中心",
  description: "泽谷业务中心精铺选品与 AI 询价工作台",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
