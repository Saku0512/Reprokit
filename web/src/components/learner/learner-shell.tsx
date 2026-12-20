import type { MouseEvent, RefObject } from "react";
import type { NoteAnswerID } from "../../learner/learning-note.ts";
import type { LearnerState } from "../../learner/lesson-data.ts";
import { LessonList } from "./lesson-catalog.tsx";
import type { NotebookEntry } from "../../learner/learning-notes.tsx";
import { ConsoleDialog, LearnerHeader, LearnerMenuDialog } from "./learner-chrome.tsx";
import { LabModal } from "./lab-modal.tsx";
import { LessonDetail } from "./lesson-views.tsx";
import { NoteEditor, NoteLibrary } from "../../learner/learning-notes.tsx";
import { LiveLessonView } from "./live-lesson-view.tsx";
import { liveLessons } from "../../learner/live-lessons.ts";

interface LearnerShellProps {
  state: LearnerState;
  dark: boolean;
  message: string;
  menuOpen: boolean;
  consoleOpen: boolean;
  menuRef: RefObject<HTMLDialogElement | null>;
  consoleDialogRef: RefObject<HTMLDialogElement | null>;
  viewRef: RefObject<HTMLDivElement | null>;
  onAction: (event: MouseEvent<HTMLDivElement>) => void;
  onMenuOpen: () => void;
  onMenuOpenChange: (open: boolean) => void;
  onConsoleOpenChange: (open: boolean) => void;
  onDarkToggle: () => void;
  onPhaseChange: (phase: number) => void;
  onStateChange: (patch: Partial<LearnerState>) => void;
  activeNote: NotebookEntry;
  entries: NotebookEntry[];
  onNoteAnswer: (id: NoteAnswerID, answer: string) => void;
  onNoteStep: (step: number) => void;
  onNoteSave: () => void;
  onNoteRetry: () => void;
  onNoteEdit: (webLessonId?: string) => void;
  onNoteRead: (webLessonId?: string) => void;
  onNoteBack: () => void;
}

export function LearnerShell({
  state,
  dark,
  message,
  menuOpen,
  consoleOpen,
  menuRef,
  consoleDialogRef,
  viewRef,
  onAction,
  onMenuOpen,
  onMenuOpenChange,
  onConsoleOpenChange,
  onDarkToggle,
  onPhaseChange,
  onStateChange,
  activeNote,
  entries,
  onNoteAnswer,
  onNoteStep,
  onNoteSave,
  onNoteRetry,
  onNoteEdit,
  onNoteRead,
  onNoteBack,
}: LearnerShellProps) {
  return (
    <div onClick={onAction}>
      <div
        className={`app ${state.view === "detail" ? "learning" : state.view === "list" ? "" : "notes"}`}
      >
        <LearnerHeader
          state={state}
          menuOpen={menuOpen}
          consoleOpen={consoleOpen}
          onMenuOpen={onMenuOpen}
          onDarkToggle={onDarkToggle}
        />
        <div id="view" ref={viewRef} style={{ minHeight: 0, overflow: "hidden" }}>
          {state.view === "list" && <LessonList state={state} />}
          {state.view === "live" && (
            <LiveLessonView
              key={state.liveLessonId}
              lesson={liveLessons.find(({ metadata }) => metadata.id === state.liveLessonId)!}
            />
          )}
          {state.view === "detail" ? (
            <LessonDetail
              key={state.webLessonId ?? "fb"}
              state={state}
              onPhaseChange={onPhaseChange}
            />
          ) : null}
          {state.view === "notes" ? (
            <NoteLibrary
              entries={entries}
              active={activeNote}
              onEdit={onNoteEdit}
              onRead={onNoteRead}
            />
          ) : null}
          {state.view === "note" ? (
            <NoteEditor
              {...activeNote}
              onAnswer={onNoteAnswer}
              onStep={onNoteStep}
              onSave={onNoteSave}
              onRetry={onNoteRetry}
              onBack={onNoteBack}
            />
          ) : null}
        </div>
      </div>
      {state.view === "detail" && (
        <LearnerMenuDialog state={state} dialogRef={menuRef} onOpenChange={onMenuOpenChange} />
      )}
      <ConsoleDialog
        state={state}
        dialogRef={consoleDialogRef}
        onOpenChange={onConsoleOpenChange}
      />
      <div id="modal">
        <LabModal state={state} onChange={onStateChange} />
      </div>
      <div className={`toast ${message ? "on" : ""}`} id="toast" role="status">
        {message}
      </div>
    </div>
  );
}
