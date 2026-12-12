"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Copy, Plus, X } from "lucide-react";
import { add } from "./actions";
export function Controls({ workspace }: { workspace?: string }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 5000);
    return () => clearInterval(id);
  }, [router]);
  return (
    <>
      {workspace && (
        <>
          <button onClick={() => document.querySelector("dialog")!.showModal()}>
            <Plus size={17} /> Add project
          </button>
          <dialog>
            <form action={add}>
              <input type="hidden" name="workspace" value={workspace} />
              <div className="row">
                <h2>Add project</h2>
                <button
                  className="plain"
                  type="button"
                  aria-label="Close"
                  onClick={(e) => e.currentTarget.closest("dialog")?.close()}
                >
                  <X />
                </button>
              </div>
              <label>
                Project name
                <input
                  required
                  name="name"
                  maxLength={60}
                  placeholder="My website"
                />
              </label>
              <label>
                Website origin
                <input
                  name="origin"
                  type="url"
                  required
                  placeholder="https://example.com"
                />
              </label>
              <p>
                Use the exact protocol, hostname and port, without a page path.
              </p>
              <button>Create project</button>
            </form>
          </dialog>
        </>
      )}
    </>
  );
}
export function CopyButton({ code }: { code: string }) {
  const [label, set] = useState("Copy script");
  return (
    <button
      className="plain"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          set("Copied");
        } catch {
          set("Select and copy manually");
        }
      }}
    >
      <Copy size={15} />
      {label}
    </button>
  );
}
