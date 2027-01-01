import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { Model } from "./model";
import type { Source } from "../index";
export const Context = createContext<{
  model: Model;
  open: (index: number) => void;
  go: (tab: string) => void;
}>(null!);
export const useReport = () => useContext(Context);
export function Link({ s, children }: { s: Source; children?: ReactNode }) {
  const { model, open } = useReport();
  const r = model.records[s.index]!;
  return (
    <button
      className="link"
      onClick={() => open(s.index)}
      title={"Inspect " + r.id + " · row " + (s.index + 1)}
    >
      {children ?? r.id}
      <ArrowUpRight size={14} />
    </button>
  );
}
export function originalText(value: unknown) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Record nesting exceeds browser display limits.";
  }
}
export function Drawer({ index, close }: { index: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { model } = useReport();
  const r = model.records[index]!;
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const json = originalText(r.original);
  return (
    <dialog
      aria-labelledby="drawer-heading"
      ref={ref}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
    >
      <article>
        <div className="row">
          <strong>Source filing · Row {index + 1}</strong>
          <button
            aria-label="Close filing"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <h2 id="drawer-heading">{r.id}</h2>
        <p>
          {r.form} · {r.filed}
        </p>
        <span className="badge">{r.status}</span>
        <h3>Original record</h3>
        <pre>{json}</pre>
      </article>
    </dialog>
  );
}
export function Page<T>({
  items,
  render,
  size = 15,
}: {
  items: T[];
  render: (part: T[]) => ReactNode;
  size?: number;
}) {
  const [page, set] = useState(0);
  const last = Math.ceil(items.length / size) - 1;
  const p = Math.min(page, last);
  if (!items.length) return <p className="empty">No matching records.</p>;
  return (
    <>
      {render(items.slice(p * size, p * size + size))}
      {last > 0 && (
        <div className="row pager">
          <button disabled={!p} onClick={() => set(p - 1)}>
            Previous
          </button>
          {p + 1} / {last + 1}
          <button disabled={p === last} onClick={() => set(p + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}
