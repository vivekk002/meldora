import { ClerkProvider } from "@clerk/nextjs";

export default function CompleteAuthLayout({ children }: { children: React.ReactNode }) {
  return <ClerkProvider>{children}</ClerkProvider>;
}
