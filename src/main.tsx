import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "./index.css";
import { HomePage } from "@/home-page";
import { ConfirmDialogProvider } from "@/components/confirm-dialog";
import { Toaster } from "@/components/ui/sonner";
import { handleRedirect, isConfigured } from "@/lib/auth";

function SetupNotice() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-bold">Almost there</h1>
      <p className="mt-3 text-sm">
        Paste the Application (client) ID of your app registration into <code>src/config.ts</code> and publish again. See the README, step 2.
      </p>
    </main>
  );
}

function SignInError({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-bold">Sign-in didn't work</h1>
      <p className="mt-3 text-sm">{message}</p>
      <a className="mt-6 inline-block font-medium underline" href={window.location.pathname}>
        Try again
      </a>
    </main>
  );
}

async function start() {
  const root = createRoot(document.getElementById("root")!);
  if (!isConfigured()) {
    root.render(<SetupNotice />);
    return;
  }
  try {
    await handleRedirect();
  } catch (e) {
    root.render(<SignInError message={e instanceof Error ? e.message : "Unknown error"} />);
    return;
  }
  root.render(
    <StrictMode>
      <ConfirmDialogProvider>
        <main className="flex min-h-screen flex-col">
          <HomePage />
        </main>
        <Toaster />
      </ConfirmDialogProvider>
    </StrictMode>,
  );
}

void start();
