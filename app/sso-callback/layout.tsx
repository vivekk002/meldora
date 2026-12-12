import { ClerkProvider } from "@clerk/nextjs";

export default function SSOCallbackLayout({ children }: { children: React.ReactNode }) {
  return <ClerkProvider>{children}</ClerkProvider>;
}
