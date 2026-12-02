import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { PROJECT_NAME_MAX_LENGTH } from "@scope/contracts";
import { routes } from "@/app/routes";
import { BottomSheet, Button, Input, SegmentedControl, Textarea } from "@/design-system";
import { ApiError } from "@/services/api/ApiError";
import { useAppStore } from "@/store/useAppStore";

export interface CreateProjectSheetProps {
  open: boolean;
  onClose: () => void;
}

type CreateMode = "blank" | "csv";

const CSV_TEMPLATE_HREF = "/templates/po-checklist.csv";

export function CreateProjectSheet({ open, onClose }: CreateProjectSheetProps) {
  const navigate = useNavigate();
  const createProject = useAppStore((s) => s.createProject);
  const importProjectCsv = useAppStore((s) => s.importProjectCsv);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<CreateMode>("blank");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [csvText, setCsvText] = useState<string | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setMode("blank");
    setName("");
    setDescription("");
    setStartDate("");
    setDeadline("");
    setCsvText(null);
    setCsvFileName(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const onCsvFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setCsvText(null);
      setCsvFileName(null);
      return;
    }
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv" && file.type !== "application/vnd.ms-excel") {
      setError("Choose a .csv file from the PO checklist template.");
      setCsvText(null);
      setCsvFileName(null);
      e.target.value = "";
      return;
    }
    try {
      const text = await file.text();
      setCsvText(text);
      setCsvFileName(file.name);
      setError(null);
      if (!name.trim()) {
        const guessed = file.name.replace(/\.csv$/i, "").replace(/[_-]+/g, " ").trim();
        if (guessed) setName(guessed.slice(0, PROJECT_NAME_MAX_LENGTH));
      }
    } catch {
      setError("Could not read that file. Try exporting the checklist as CSV again.");
      setCsvText(null);
      setCsvFileName(null);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give the project a name.");
      return;
    }
    if (startDate && deadline && deadline < startDate) {
      setError("The deadline must be after the start date.");
      return;
    }
    if (mode === "csv" && !csvText?.trim()) {
      setError("Upload a PO checklist CSV file.");
      return;
    }
    setBusy(true);
    try {
      const dates = { startDate: startDate || null, deadline: deadline || null };
      const project =
        mode === "csv"
          ? await importProjectCsv({ name, description, csv: csvText!, ...dates })
          : await createProject({ name, description, ...dates });
      reset();
      onClose();
      navigate(routes.project(project.uuid));
    } catch (err) {
      setError(ApiError.message(err, "Something went wrong. Your entries are kept — try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="New project"
      description="Start blank, or import scopes and tasks from a PO checklist CSV."
      snapPoints={[0.82, 0.96]}
      desktop="dialog"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" className="flex-1" type="submit" form="create-project-form" loading={busy}>
            {mode === "csv" ? "Import project" : "Create project"}
          </Button>
        </div>
      }
    >
      <form id="create-project-form" onSubmit={submit} className="flex flex-col gap-4 pt-1" noValidate>
        <SegmentedControl
          layoutId="create-project-mode"
          ariaLabel="How to create the project"
          value={mode}
          onChange={setMode}
          options={[
            { value: "blank", label: "Blank" },
            { value: "csv", label: "From CSV" },
          ]}
        />

        <Input
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Treasury Payment Gateway"
          maxLength={PROJECT_NAME_MAX_LENGTH}
          required
          data-autofocus
          error={error && !name.trim() ? error : undefined}
        />
        <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is in scope?" />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Start date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="Deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} min={startDate || undefined} />
        </div>

        {mode === "csv" && (
          <div className="flex flex-col gap-2 rounded-lg border border-hairline bg-surface-sunken/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">PO checklist CSV</p>
              <a
                href={CSV_TEMPLATE_HREF}
                download="po-checklist-template.csv"
                className="text-sm font-medium text-accent hover:underline"
              >
                Download template
              </a>
            </div>
            <p className="text-xs text-ink-muted">
              Use a file with <span className="font-medium text-ink">Item Description</span> and{" "}
              <span className="font-medium text-ink">PO Statuses</span> columns. Section headers become scopes; rows with a status become tasks.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm text-ink file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-ink file:shadow-float"
              onChange={onCsvFile}
            />
            {csvFileName && (
              <p className="text-xs text-ink-muted">
                Selected: <span className="text-ink">{csvFileName}</span>
              </p>
            )}
          </div>
        )}

        {error && (name.trim() || mode === "csv") && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </form>
    </BottomSheet>
  );
}
