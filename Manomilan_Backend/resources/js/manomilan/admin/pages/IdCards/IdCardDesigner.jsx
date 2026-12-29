import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  EyeOff,
  GripVertical,
  Italic,
  LayoutGrid,
  ListChecks,
  LoaderCircle,
  Maximize2,
  Minus,
  Move,
  Palette,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Type,
  Underline,
  Users,
  X,
} from "lucide-react";
import IdCardPreview from "./IdCardPreview.jsx";
import { FALLBACK_SETTINGS } from "./idCardDefaults.js";

const SAMPLE_CANDIDATE = {
  full_name: "Rahul Sham Sharma",
  unique_id_number: "MM-01-001",
  mobile: "+91 98765 43210",
  birth_date: "1994-06-18",
  age_group: "02",
  age_group_label: "26-30",
  gender: "Groom",
  registration_number: "MM-2026-00124",
  city: "Ahmedabad",
  campaign_title: "Aaryans Manomilan 2026",
};

const POSITIONABLE_ELEMENTS = [
  { key: "branding", label: "Logo and organization name" },
  { key: "photo", label: "Candidate photo" },
  { key: "name", label: "Name" },
  { key: "uniqueId", label: "Unique ID" },
  { key: "mobile", label: "Mobile" },
  { key: "dob", label: "Date of birth" },
  { key: "ageGroup", label: "Age group" },
  { key: "gender", label: "Gender" },
  { key: "registrationNumber", label: "Registration number" },
  { key: "city", label: "City" },
  { key: "campaign", label: "Melava campaign" },
  { key: "customText", label: "Custom text" },
  { key: "footer", label: "Footer" },
];

const FIELD_VISIBILITY_SETTINGS = {
  name: "showName",
  uniqueId: "showUniqueId",
  mobile: "showMobile",
  dob: "showDob",
  ageGroup: "showAgeGroup",
  gender: "showGender",
  registrationNumber: "showRegistrationNumber",
  city: "showCity",
  campaign: "showCampaign",
};

const TABS = [
  { key: "layout", label: "Layout", icon: LayoutGrid },
  { key: "style", label: "Style", icon: Palette },
  { key: "content", label: "Content", icon: ListChecks },
  { key: "ages", label: "Age groups", icon: Users },
];

const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const clampPercent = (value) => Math.min(100, Math.max(3, value));

/* -------------------------------------------------------------------------- */
/*  Self-contained design system + iOS-style motion                           */
/* -------------------------------------------------------------------------- */
const DESIGNER_CSS = `
.idd {
  --idd-accent: #0d9488;
  --idd-accent-2: #14b8a6;
  --idd-accent-soft: rgba(13,148,136,.11);
  --idd-surface: #ffffff;
  --idd-surface-2: #f4f6f8;
  --idd-line: rgba(15,23,42,.09);
  --idd-text: #0f172a;
  --idd-muted: #64748b;
  --idd-danger: #e5484d;
  --idd-shadow: 0 1px 2px rgba(15,23,42,.04), 0 12px 32px -18px rgba(15,23,42,.25);
  --idd-spring: cubic-bezier(0.32, 0.72, 0, 1);
  --idd-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
  color-scheme: light;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
  color: var(--idd-text);
}
@media (max-width: 1080px) { .idd { grid-template-columns: minmax(0, 1fr); } }
.idd-panel, .idd-panel *, .idd-head, .idd-head *, .idd-selected, .idd-selected *, .idd-fmt, .idd-fmt *, .idd-hint { box-sizing: border-box; }

.idd-panel, .idd-preview {
  background: var(--idd-surface);
  border: 1px solid var(--idd-line);
  border-radius: 24px;
  box-shadow: var(--idd-shadow);
  animation: idd-enter 700ms var(--idd-spring) both;
}
.idd-preview { animation-delay: 90ms; }
@keyframes idd-enter { from { opacity: 0; transform: translateY(18px) scale(0.985); } }
.idd-aside { position: sticky; top: 16px; align-self: start; }
@media (max-width: 1080px) { .idd-aside { position: static; } }

/* header */
.idd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 22px 22px 8px; }
.idd-head h2 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
.idd-head p { margin: 4px 0 0; font-size: 13px; color: var(--idd-muted); }

/* buttons */
.idd-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: 40px; padding: 0 16px; border: 0; border-radius: 12px;
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, var(--idd-accent), var(--idd-accent-2));
  box-shadow: 0 8px 20px -10px rgba(13,148,136,.8);
  position: relative; overflow: hidden;
  transition: transform 240ms var(--idd-bounce), box-shadow 300ms ease, opacity 200ms ease;
}
.idd-btn:not(:disabled):hover { transform: translateY(-1px); box-shadow: 0 12px 24px -10px rgba(13,148,136,.85); }
.idd-btn:not(:disabled):active { transform: scale(0.95); }
.idd-btn:disabled { opacity: .55; cursor: not-allowed; }
.idd-btn.ghost {
  color: var(--idd-text); background: var(--idd-surface-2); box-shadow: none;
  border: 1px solid var(--idd-line);
}
.idd-btn.ghost.is-active { background: var(--idd-accent-soft); color: var(--idd-accent); border-color: var(--idd-accent); }
.idd-btn.small { height: 34px; padding: 0 12px; font-size: 13px; border-radius: 10px; }
.idd-btn.icon { width: 34px; padding: 0; }
.idd-btn.danger { color: var(--idd-danger); }
.idd-btn:focus-visible, .idd-tab:focus-visible, .idd-seg button:focus-visible { outline: 2px solid var(--idd-accent); outline-offset: 2px; }
.idd-spin { animation: idd-spin .9s linear infinite; }
@keyframes idd-spin { to { transform: rotate(360deg); } }

/* tabs */
.idd-tabs {
  position: relative; display: grid; grid-template-columns: repeat(4, 1fr);
  margin: 12px 22px 0; padding: 4px; border-radius: 14px;
  background: var(--idd-surface-2); border: 1px solid var(--idd-line);
}
.idd-tab-indicator {
  position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc((100% - 8px) / 4);
  border-radius: 10px; background: var(--idd-surface);
  box-shadow: 0 2px 8px rgba(15,23,42,.14);
  transform: translateX(calc(var(--idd-tab, 0) * 100%));
  transition: transform 520ms var(--idd-spring);
}
.idd-tab {
  position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; gap: 7px;
  height: 38px; border: 0; background: transparent; cursor: pointer;
  font: inherit; font-size: 13.5px; font-weight: 600; color: var(--idd-muted);
  border-radius: 10px; transition: color 300ms ease;
}
.idd-tab.is-active { color: var(--idd-text); }
.idd-tab.is-active svg { color: var(--idd-accent); }
@media (max-width: 560px) { .idd-tab span { display: none; } }

/* body */
.idd-body { padding: 18px 22px 8px; }
.idd-pane { display: flex; flex-direction: column; gap: 14px; animation: idd-pane 560ms var(--idd-spring) both; }
@keyframes idd-pane { from { opacity: 0; transform: translateX(16px); } }
.idd-card {
  padding: 16px; border-radius: 18px;
  background: var(--idd-surface-2); border: 1px solid var(--idd-line);
  animation: idd-card 560ms var(--idd-spring) both;
  animation-delay: calc(var(--i, 0) * 60ms);
}
@keyframes idd-card { from { opacity: 0; transform: translateY(12px); } }
.idd-card h3 { margin: 0 0 2px; font-size: 14.5px; font-weight: 700; letter-spacing: -0.01em; }
.idd-card > p, .idd-card-sub { margin: 0 0 12px; font-size: 12.5px; color: var(--idd-muted); }
.idd-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.idd-card-head p { margin: 2px 0 0; font-size: 12.5px; color: var(--idd-muted); }

/* fields */
.idd-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.idd-span-2 { grid-column: span 2; }
.idd-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.idd-field > span { font-size: 12px; font-weight: 600; color: var(--idd-muted); }
.idd-field input[type="text"], .idd-field input[type="number"], .idd-field select {
  width: 100%; height: 40px; padding: 0 12px; border-radius: 12px;
  border: 1px solid var(--idd-line); background: var(--idd-surface); color: var(--idd-text);
  font: inherit; font-size: 14px; outline: none;
  transition: border-color 220ms ease, box-shadow 220ms ease;
}
.idd-field input:focus, .idd-field select:focus { border-color: var(--idd-accent); box-shadow: 0 0 0 4px var(--idd-accent-soft); }
.idd-field input:disabled { opacity: .5; }
.idd-color { display: flex; align-items: center; gap: 8px; }
.idd-color input[type="color"] {
  flex: none; width: 40px; height: 40px; padding: 3px; border-radius: 12px; cursor: pointer;
  border: 1px solid var(--idd-line); background: var(--idd-surface);
  transition: transform 240ms var(--idd-bounce);
}
.idd-color input[type="color"]:hover { transform: scale(1.08); }
.idd-range { width: 100%; accent-color: var(--idd-accent); }

/* segmented control */
.idd-seg {
  position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;
  padding: 3px; border-radius: 12px; background: var(--idd-surface); border: 1px solid var(--idd-line);
}
.idd-seg-thumb {
  position: absolute; top: 3px; bottom: 3px; left: 3px; border-radius: 9px;
  width: calc((100% - 6px) / var(--n, 2));
  background: var(--idd-accent-soft); box-shadow: inset 0 0 0 1px var(--idd-accent);
  transform: translateX(calc(var(--idx, 0) * 100%));
  transition: transform 460ms var(--idd-spring);
}
.idd-seg button {
  position: relative; z-index: 1; height: 34px; border: 0; background: transparent; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  font: inherit; font-size: 13px; font-weight: 600; color: var(--idd-muted); border-radius: 9px;
  transition: color 240ms ease;
}
.idd-seg button.is-active { color: var(--idd-accent); }

/* iOS switch */
.idd-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 0; cursor: pointer; }
.idd-switch + .idd-switch { border-top: 1px solid var(--idd-line); }
.idd-switch > span:first-child { font-size: 14px; }
.idd-switch input { position: absolute; opacity: 0; pointer-events: none; }
.idd-track {
  position: relative; flex: none; width: 46px; height: 28px; border-radius: 99px;
  background: rgba(120,120,128,.32);
  transition: background 320ms ease;
}
.idd-track::after {
  content: ""; position: absolute; top: 2px; left: 2px; width: 24px; height: 24px; border-radius: 50%;
  background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.28);
  transition: transform 420ms var(--idd-bounce), width 220ms ease;
}
.idd-switch:active .idd-track::after { width: 29px; }
.idd-switch input:checked + .idd-track { background: #34c759; }
.idd-switch input:checked + .idd-track::after { transform: translateX(18px); }
.idd-switch:active input:checked + .idd-track::after { transform: translateX(13px); }
.idd-switch input:focus-visible + .idd-track { outline: 2px solid var(--idd-accent); outline-offset: 2px; }
.idd-switch-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 22px; }
.idd-switch-grid .idd-switch:nth-child(2) { border-top: 0; }
@media (max-width: 560px) {
  .idd-switch-grid { grid-template-columns: minmax(0, 1fr); }
  .idd-switch-grid .idd-switch:nth-child(2) { border-top: 1px solid var(--idd-line); }
}

/* age groups */
.idd-age {
  display: grid; grid-template-columns: 0.8fr 1.2fr 0.8fr 0.8fr auto; gap: 10px; align-items: end;
  padding: 12px; border-radius: 14px; background: var(--idd-surface); border: 1px solid var(--idd-line);
  animation: idd-card 520ms var(--idd-spring) both; animation-delay: calc(var(--i, 0) * 50ms);
}
@media (max-width: 640px) { .idd-age { grid-template-columns: repeat(2, 1fr); } }
.idd-age-list { display: flex; flex-direction: column; gap: 10px; }
.idd-empty { padding: 18px; text-align: center; font-size: 13px; color: var(--idd-muted); border: 1px dashed var(--idd-line); border-radius: 14px; }

/* sticky save bar */
.idd-savebar {
  position: sticky; bottom: 0; z-index: 5;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin-top: 10px; padding: 14px 22px;
  border-radius: 0 0 24px 24px; border-top: 1px solid var(--idd-line);
  background: color-mix(in srgb, var(--idd-surface) 88%, transparent);
  backdrop-filter: saturate(180%) blur(14px);
  -webkit-backdrop-filter: saturate(180%) blur(14px);
}
.idd-savebar small { color: var(--idd-muted); font-size: 12.5px; }

/* preview */
.idd-preview-body { padding: 4px 22px 22px; }
.idd-preview-body .idc-preview-stage {
  margin-top: 8px;
  border-radius: 18px;
  border: 1px solid var(--idd-line);
  background:
    linear-gradient(45deg, rgba(120,120,128,.08) 25%, transparent 25%, transparent 75%, rgba(120,120,128,.08) 75%),
    linear-gradient(45deg, rgba(120,120,128,.08) 25%, transparent 25%, transparent 75%, rgba(120,120,128,.08) 75%),
    var(--idd-surface-2);
  background-size: 18px 18px, 18px 18px, auto;
  background-position: 0 0, 9px 9px, 0 0;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
}
.idd-size-pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 99px;
  font-size: 12px; font-weight: 600; color: var(--idd-accent); background: var(--idd-accent-soft);
  font-variant-numeric: tabular-nums;
}
.idd-hint { margin: 12px 0 0; padding: 10px 12px; border-radius: 12px; font-size: 12.5px; line-height: 1.5; color: var(--idd-muted); background: var(--idd-surface-2); }
.idd-selected { margin-top: 14px; padding: 16px; border-radius: 18px; background: var(--idd-surface-2); border: 1px solid var(--idd-line); display: flex; flex-direction: column; gap: 12px; }

/* floating properties panel (portal) */
.idd-fmt {
  --idd-accent: #0d9488;
  --idd-accent-2: #14b8a6;
  --idd-accent-soft: rgba(13,148,136,.11);
  --idd-surface: #ffffff;
  --idd-surface-2: #f4f6f8;
  --idd-line: rgba(15,23,42,.09);
  --idd-text: #0f172a;
  --idd-muted: #64748b;
  --idd-danger: #e5484d;
  --idd-shadow: 0 1px 2px rgba(15,23,42,.04), 0 12px 32px -18px rgba(15,23,42,.25);
  --idd-spring: cubic-bezier(0.32, 0.72, 0, 1);
  --idd-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
  position: fixed;
  z-index: 1300;
  display: flex;
  flex-direction: column;
  max-width: calc(100vw - 16px);
  overflow: hidden;
  border-radius: 20px;
  background: var(--idd-surface);
  border: 1px solid var(--idd-line);
  box-shadow: 0 28px 70px -20px rgba(15,23,42,.55), 0 3px 12px rgba(15,23,42,.08);
  color: var(--idd-text);
  text-align: left;
  font-size: 13px;
  line-height: 1.4;
  animation: idd-panel-in 220ms var(--idd-spring) both;
}
@keyframes idd-panel-in { from { opacity: 0; } }
.idd-fmt.is-minimized { min-height: 0; }
.idd-fmt.is-compact { left: 8px; right: 8px; bottom: 8px; width: auto; max-width: none; }
.idd-fmt-head {
  flex: 0 0 auto;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-height: 52px; padding: 10px 10px 10px 14px;
  border-bottom: 1px solid var(--idd-line);
  background: var(--idd-surface);
  cursor: grab;
  touch-action: none;
  -webkit-user-select: none; user-select: none;
}
.idd-fmt-head:active { cursor: grabbing; }
.idd-fmt.is-compact .idd-fmt-head { cursor: default; touch-action: auto; }
.idd-fmt.is-minimized .idd-fmt-head { border-bottom: 0; }
.idd-fmt-title { display: flex; align-items: center; gap: 8px; min-width: 0; }
.idd-fmt-grip { flex: none; color: var(--idd-muted); }
.idd-fmt-title strong { min-width: 0; overflow: hidden; font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; text-overflow: ellipsis; white-space: nowrap; }
.idd-fmt-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 4px; }
.idd-fmt-iconbtn {
  display: grid; width: 30px; height: 30px; place-items: center; padding: 0;
  border: 1px solid transparent; border-radius: 9px; background: transparent;
  color: var(--idd-muted); cursor: pointer;
  transition: background 180ms ease, color 180ms ease, border-color 180ms ease;
}
.idd-fmt-iconbtn:hover { background: var(--idd-surface-2); color: var(--idd-text); border-color: var(--idd-line); }
.idd-fmt-iconbtn:focus-visible { outline: 2px solid var(--idd-accent); outline-offset: 2px; }
.idd-fmt-body {
  flex: 1 1 auto; min-height: 0; overflow-x: hidden; overflow-y: auto;
  padding: 12px 14px 14px;
  overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #cbd5e1 transparent;
}
.idd-fmt-body::-webkit-scrollbar { width: 8px; }
.idd-fmt-body::-webkit-scrollbar-thumb { border: 2px solid var(--idd-surface); border-radius: 99px; background: #cbd5e1; }
.idd-fmt.is-minimized .idd-fmt-body, .idd-fmt.is-minimized .idd-fmt-resize { display: none; }
.idd-fmt-section { border: 1px solid var(--idd-line); border-radius: 14px; background: var(--idd-surface-2); overflow: hidden; }
.idd-fmt-section + .idd-fmt-section { margin-top: 10px; }
.idd-fmt-section-head {
  display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 12px; border: 0; background: transparent; color: var(--idd-text);
  font: inherit; font-size: 12.5px; font-weight: 700; text-align: left; cursor: pointer;
}
.idd-fmt-section-head:focus-visible { outline: 2px solid var(--idd-accent); outline-offset: -2px; border-radius: 12px; }
.idd-fmt-section-title { display: inline-flex; align-items: center; gap: 7px; }
.idd-fmt-section-title svg { color: var(--idd-accent); }
.idd-fmt-section-head > svg { flex: none; color: var(--idd-muted); transition: transform 220ms ease; }
.idd-fmt-section-head[aria-expanded="true"] > svg { transform: rotate(180deg); }
.idd-fmt-section-body { display: flex; flex-direction: column; gap: 10px; padding: 0 12px 12px; }
.idd-fmt .idd-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.idd-fmt .idd-field { gap: 5px; }
.idd-fmt .idd-field > span { font-size: 11.5px; }
.idd-fmt .idd-field input[type="text"], .idd-fmt .idd-field input[type="number"], .idd-fmt .idd-field select {
  height: 36px; padding: 0 10px; border-radius: 10px; font-size: 13px;
}
.idd-fmt .idd-color { gap: 6px; }
.idd-fmt .idd-color input[type="color"], .idd-fmt .idd-field input[type="color"] {
  flex: none; width: 38px; height: 36px; padding: 3px; border-radius: 10px;
  border: 1px solid var(--idd-line); background: var(--idd-surface); cursor: pointer;
}
.idd-fmt .idd-color input[type="text"] { min-width: 0; padding: 0 9px; }
.idd-fmt .idd-switch { padding: 5px 0; }
.idd-fmt .idd-switch > span:first-child { font-size: 12.5px; }
.idd-fmt .idd-switch + .idd-switch { border-top: 1px solid var(--idd-line); }
.idd-fmt .idd-seg button { height: 32px; font-size: 12px; }
.idd-fmt .idd-range { width: 100%; }
.idd-fmt-toolrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.idd-fmt-toolrow .idd-btn.icon { width: 36px; height: 36px; padding: 0; }
.idd-fmt-inline-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.idd-fmt-footer { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--idd-line); }
.idd-fmt-resize { position: absolute; right: 0; bottom: 0; z-index: 2; display: grid; width: 20px; height: 20px; place-items: center; color: var(--idd-muted); cursor: nwse-resize; touch-action: none; }
.idd-fmt-resize::before { width: 9px; height: 9px; content: ""; background: repeating-linear-gradient(135deg, transparent 0 2px, currentColor 2px 3px); clip-path: polygon(100% 0, 100% 100%, 0 100%); opacity: .65; }
.idd-fmt.is-compact .idd-fmt-resize { display: none; }

@media (prefers-reduced-motion: reduce) {
  .idd, .idd *, .idd-fmt, .idd-fmt * { animation-duration: 0.01ms !important; animation-delay: 0ms !important; transition-duration: 0.01ms !important; }
}
`;

/* -------------------------------------------------------------------------- */
/*  Small building blocks                                                     */
/* -------------------------------------------------------------------------- */
function Toggle({ label, checked, onChange }) {
  return (
    <label className="idd-switch">
      <span>{label}</span>
      <input type="checkbox" checked={checked !== false} onChange={(event) => onChange(event.target.checked)} />
      <span className="idd-track" aria-hidden="true" />
    </label>
  );
}

function Segmented({ value, options, onChange, label }) {
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  return (
    <div className="idd-seg" role="group" aria-label={label} style={{ "--n": options.length, "--idx": index }}>
      <span className="idd-seg-thumb" aria-hidden="true" />
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className={option.value === value ? "is-active" : ""}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? <option.icon size={15} /> : null}
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, className = "", children }) {
  return (
    <label className={`idd-field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function ColorField({ label, value, onChange }) {
  return (
    <Field label={label}>
      <span className="idd-color">
        <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
        <input type="text" value={value} onChange={(event) => onChange(event.target.value)} />
      </span>
    </Field>
  );
}

/* -------------------------------------------------------------------------- */
/*  Floating field properties panel                                           */
/* -------------------------------------------------------------------------- */
const PANEL_MARGIN = 12;
const PANEL_GAP = 12;
const PANEL_DEFAULT_WIDTH = 328;
const PANEL_MIN_WIDTH = 280;
const PANEL_MAX_WIDTH = 520;
const PANEL_MIN_HEIGHT = 220;
const PANEL_COMPACT_WIDTH = 640;
const PANEL_COMPACT_HEIGHT = 500;

const ELEMENT_CAPABILITIES = {
  branding: { typography: true, icon: false, label: false },
  photo: { typography: false, icon: false, label: false },
  customText: { typography: true, icon: false, label: false },
  footer: { typography: true, icon: false, label: false },
  cardBadge: { typography: true, icon: false, label: false, hideAlign: true, hidePosition: true },
  default: { typography: true, icon: true, label: true },
};

const capabilityFor = (key) => ELEMENT_CAPABILITIES[key] || ELEMENT_CAPABILITIES.default;

const numericStyleValue = (value) => {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const clampPanelValue = (value, min, max) => Math.min(max, Math.max(min, value));

const readViewportSize = () => ({
  width: typeof window === "undefined" ? 1280 : window.innerWidth,
  height: typeof window === "undefined" ? 800 : window.innerHeight,
});

const computePanelPlacement = (anchorRect, width, height, viewport, margin) => {
  const gap = PANEL_GAP;
  const maxLeft = Math.max(margin, viewport.width - margin - width);
  const maxTop = Math.max(margin, viewport.height - margin - Math.min(height, viewport.height - margin * 2));
  const clampLeft = (value) => clampPanelValue(value, margin, maxLeft);
  const clampTop = (value) => clampPanelValue(value, margin, maxTop);

  if (anchorRect.right + gap + width <= viewport.width - margin) {
    return { left: Math.round(anchorRect.right + gap), top: Math.round(clampTop(anchorRect.top)) };
  }
  if (anchorRect.left - gap - width >= margin) {
    return { left: Math.round(anchorRect.left - gap - width), top: Math.round(clampTop(anchorRect.top)) };
  }
  if (anchorRect.top - gap - height >= margin) {
    return {
      left: Math.round(clampLeft(anchorRect.left + anchorRect.width / 2 - width / 2)),
      top: Math.round(anchorRect.top - gap - height),
    };
  }
  if (anchorRect.bottom + gap + height <= viewport.height - margin) {
    return {
      left: Math.round(clampLeft(anchorRect.left + anchorRect.width / 2 - width / 2)),
      top: Math.round(anchorRect.bottom + gap),
    };
  }

  const spaceRight = viewport.width - margin - anchorRect.right - gap;
  const spaceLeft = anchorRect.left - margin - gap;
  const spaceBelow = viewport.height - margin - anchorRect.bottom - gap;
  const spaceAbove = anchorRect.top - margin - gap;

  if (Math.max(spaceRight, spaceLeft) >= Math.min(200, width * 0.65)) {
    if (spaceRight >= spaceLeft) {
      return {
        left: Math.round(clampPanelValue(anchorRect.right + gap, margin, maxLeft)),
        top: Math.round(clampTop(anchorRect.top)),
      };
    }
    return {
      left: Math.round(clampPanelValue(anchorRect.left - gap - width, margin, maxLeft)),
      top: Math.round(clampTop(anchorRect.top)),
    };
  }
  if (spaceBelow >= spaceAbove) {
    return {
      left: Math.round(clampLeft(anchorRect.left + anchorRect.width / 2 - width / 2)),
      top: Math.round(clampPanelValue(anchorRect.bottom + gap, margin, maxTop)),
    };
  }
  return {
    left: Math.round(clampLeft(anchorRect.left + anchorRect.width / 2 - width / 2)),
    top: Math.round(clampPanelValue(anchorRect.top - gap - height, margin, maxTop)),
  };
};

const clampPanelPlacement = (left, top, width, height, viewport, margin) => {
  const maxLeft = Math.max(margin, viewport.width - margin - width);
  const maxTop = Math.max(margin, viewport.height - margin - Math.min(height, viewport.height - margin * 2));
  return {
    left: Math.round(clampPanelValue(left, margin, maxLeft)),
    top: Math.round(clampPanelValue(top, margin, maxTop)),
  };
};

function PanelSection({ title, icon: Icon, open, onToggle, children }) {
  return (
    <section className="idd-fmt-section">
      <button
        type="button"
        className="idd-fmt-section-head"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="idd-fmt-section-title">
          {Icon ? <Icon size={14} /> : null}
          {title}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open ? <div className="idd-fmt-section-body">{children}</div> : null}
    </section>
  );
}

function FloatingFieldPanel({
  anchorKey,
  label,
  formattingStyle,
  settings,
  selectedPosition,
  selectedSize,
  positionLimit,
  sizeLimit,
  visibilitySetting,
  designerRef,
  onClose,
  onUpdateTextStyle,
  onClearTextStyle,
  onHideField,
  onUpdateSelectedCoordinate,
  onUpdateSelectedSize,
}) {
  const [viewport, setViewport] = useState(readViewportSize);
  const [position, setPosition] = useState(null);
  const [size, setSize] = useState({ width: null, height: null });
  const [minimized, setMinimized] = useState(false);
  const [openSections, setOpenSections] = useState({
    typography: true,
    appearance: true,
    position: true,
  });
  const panelRef = useRef(null);
  const dragCleanupRef = useRef(null);
  const userMovedRef = useRef(false);
  const pendingAutoRef = useRef(true);
  const lastViewportRef = useRef({ width: viewport.width, height: viewport.height });

  const isCompact = viewport.width < PANEL_COMPACT_WIDTH || viewport.height < PANEL_COMPACT_HEIGHT;
  const margin = isCompact ? 8 : PANEL_MARGIN;
  const defaultPanelWidth = Math.min(PANEL_DEFAULT_WIDTH, Math.max(PANEL_MIN_WIDTH, viewport.width - margin * 2));
  const capabilities = capabilityFor(anchorKey);
  const hasTypography = capabilities.typography;
  const hasPosition = !capabilities.hidePosition;
  const visibilityToggle = Boolean(visibilitySetting);
  const showIconToggle = capabilities.icon && visibilityToggle;
  const showLabelToggle = capabilities.label && visibilityToggle;

  useEffect(() => {
    let frame = 0;
    const updateViewport = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const next = readViewportSize();
        setViewport((previous) => (
          previous.width === next.width && previous.height === next.height ? previous : next
        ));
      });
    };
    window.addEventListener("resize", updateViewport);
    window.addEventListener("orientationchange", updateViewport);
    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener("resize", updateViewport);
    visualViewport?.addEventListener("scroll", updateViewport);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateViewport);
      visualViewport?.removeEventListener("resize", updateViewport);
      visualViewport?.removeEventListener("scroll", updateViewport);
    };
  }, []);

  useEffect(() => () => {
    dragCleanupRef.current?.();
  }, []);

  useLayoutEffect(() => {
    if (isCompact) return;
    const panel = panelRef.current;
    if (!panel) return;

    const resolveAnchorRect = () => {
      const root = designerRef?.current;
      const anchor = root?.querySelector(`[data-idc-element="${anchorKey}"]`);
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        if (rect.width || rect.height) return rect;
      }
      const card = root?.querySelector(".idc-preview-stage .idc-card");
      if (card) return card.getBoundingClientRect();
      return {
        left: viewport.width / 2 - 40,
        right: viewport.width / 2 + 40,
        top: viewport.height / 2 - 30,
        bottom: viewport.height / 2 + 30,
        width: 80,
        height: 60,
      };
    };

    const rect = panel.getBoundingClientRect();
    const width = rect.width || defaultPanelWidth;
    const height = rect.height || 360;
    const viewportChanged = lastViewportRef.current.width !== viewport.width
      || lastViewportRef.current.height !== viewport.height;
    lastViewportRef.current = { width: viewport.width, height: viewport.height };

    if (pendingAutoRef.current || !position) {
      pendingAutoRef.current = false;
      userMovedRef.current = false;
      setPosition(computePanelPlacement(resolveAnchorRect(), width, height, viewport, margin));
      return;
    }
    if (viewportChanged && !userMovedRef.current) {
      setPosition(computePanelPlacement(resolveAnchorRect(), width, height, viewport, margin));
      return;
    }
    const clamped = clampPanelPlacement(position.left, position.top, width, height, viewport, margin);
    if (Math.abs(clamped.left - position.left) > 0.5 || Math.abs(clamped.top - position.top) > 0.5) {
      setPosition(clamped);
    }
  }, [anchorKey, defaultPanelWidth, designerRef, isCompact, margin, minimized, position, size.height, size.width, viewport]);

  const toggleSection = (key) => {
    setOpenSections((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const startWindowDrag = (event, onMove) => {
    dragCleanupRef.current?.();
    const pointerId = event.pointerId;
    const handleMove = (moveEvent) => {
      if (pointerId !== undefined && moveEvent.pointerId !== pointerId) return;
      onMove(moveEvent);
    };
    const handleEnd = (endEvent) => {
      if (endEvent && pointerId !== undefined && endEvent.pointerId !== undefined && endEvent.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleEnd);
      window.removeEventListener("pointercancel", handleEnd);
      window.removeEventListener("blur", handleEnd);
      document.body.style.userSelect = "";
      dragCleanupRef.current = null;
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleEnd);
    window.addEventListener("pointercancel", handleEnd);
    window.addEventListener("blur", handleEnd);
    document.body.style.userSelect = "none";
    dragCleanupRef.current = handleEnd;
  };

  const startPanelDrag = (event) => {
    if (isCompact || !position) return;
    if (event.button !== undefined && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("button, input, select, textarea, a")) return;
    const panel = panelRef.current;
    if (!panel) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panel.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const startLeft = rect.left;
    const startTop = rect.top;
    const width = rect.width;
    const height = rect.height;
    userMovedRef.current = true;
    startWindowDrag(event, (moveEvent) => {
      const liveViewport = readViewportSize();
      const maxLeft = Math.max(margin, liveViewport.width - margin - width);
      const maxTop = Math.max(margin, liveViewport.height - margin - Math.min(height, liveViewport.height - margin * 2));
      setPosition({
        left: Math.round(clampPanelValue(startLeft + moveEvent.clientX - startX, margin, maxLeft)),
        top: Math.round(clampPanelValue(startTop + moveEvent.clientY - startY, margin, maxTop)),
      });
    });
  };

  const startPanelResize = (event) => {
    if (isCompact || minimized) return;
    if (event.button !== undefined && event.button !== 0) return;
    const panel = panelRef.current;
    if (!panel) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panel.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = rect.width;
    const startHeight = rect.height;
    const startLeft = rect.left;
    const startTop = rect.top;
    userMovedRef.current = true;
    startWindowDrag(event, (moveEvent) => {
      const liveViewport = readViewportSize();
      const maxWidth = Math.min(
        PANEL_MAX_WIDTH,
        Math.max(PANEL_MIN_WIDTH, liveViewport.width - margin - startLeft),
      );
      const maxHeight = Math.max(120, liveViewport.height - margin - startTop);
      const nextWidth = clampPanelValue(
        startWidth + moveEvent.clientX - startX,
        Math.min(PANEL_MIN_WIDTH, maxWidth),
        maxWidth,
      );
      const nextHeight = clampPanelValue(
        startHeight + moveEvent.clientY - startY,
        Math.min(PANEL_MIN_HEIGHT, maxHeight),
        maxHeight,
      );
      setSize({ width: Math.round(nextWidth), height: Math.round(nextHeight) });
    });
  };

  const resolvedWeight = numericStyleValue(formattingStyle.fontWeight);
  const isBold = resolvedWeight !== null ? resolvedWeight >= 700 : Boolean(formattingStyle.bold);
  const fontWeightValue = resolvedWeight !== null
    ? String(resolvedWeight)
    : formattingStyle.bold === true ? "800" : formattingStyle.bold === false ? "400" : "";
  const backgroundColorValue = formattingStyle.backgroundColor && formattingStyle.backgroundColor !== "transparent"
    ? formattingStyle.backgroundColor
    : "#f7ebe9";
  const borderColorValue = formattingStyle.borderColor || settings.borderColor || "#d7ad55";

  const desktopAvailableHeight = Math.max(60, viewport.height - margin - (position?.top ?? margin));
  const compactMaxHeight = Math.max(
    120,
    Math.min(viewport.height - margin * 2, Math.max(240, viewport.height * 0.78)),
  );
  const resolvedWidth = size.width
    ? Math.min(size.width, Math.max(PANEL_MIN_WIDTH, viewport.width - margin * 2))
    : defaultPanelWidth;

  const panelStyle = isCompact
    ? {
        left: margin,
        right: margin,
        bottom: margin,
        top: "auto",
        width: "auto",
        maxWidth: "none",
        maxHeight: `${Math.round(compactMaxHeight)}px`,
        height: "auto",
      }
    : {
        left: position?.left ?? margin,
        top: position?.top ?? margin,
        width: `${Math.round(resolvedWidth)}px`,
        maxWidth: `calc(100vw - ${margin * 2}px)`,
        maxHeight: `${Math.round(desktopAvailableHeight)}px`,
        height: minimized
          ? "auto"
          : size.height
            ? `${Math.round(clampPanelValue(size.height, PANEL_MIN_HEIGHT, Math.max(PANEL_MIN_HEIGHT, desktopAvailableHeight)))}px`
            : "auto",
        visibility: position ? "visible" : "hidden",
      };

  return createPortal(
    <div
      ref={panelRef}
      className={`idd-fmt ${isCompact ? "is-compact" : ""} ${minimized ? "is-minimized" : ""}`.trim()}
      style={panelStyle}
      role="dialog"
      aria-label={`${label} properties`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="idd-fmt-head" onPointerDown={startPanelDrag}>
        <div className="idd-fmt-title">
          {!isCompact ? <GripVertical size={15} className="idd-fmt-grip" aria-hidden="true" /> : null}
          <strong title={label}>{label}</strong>
        </div>
        <div className="idd-fmt-actions">
          <button
            type="button"
            className="idd-fmt-iconbtn"
            onClick={() => setMinimized((value) => !value)}
            aria-label={minimized ? "Restore properties panel" : "Minimize properties panel"}
            title={minimized ? "Restore" : "Minimize"}
          >
            {minimized ? <Maximize2 size={15} /> : <Minus size={15} />}
          </button>
          <button
            type="button"
            className="idd-fmt-iconbtn"
            onClick={onClose}
            aria-label="Close properties panel"
            title="Close"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="idd-fmt-body">
        {hasTypography ? (
          <PanelSection
            title="Typography"
            icon={Type}
            open={openSections.typography}
            onToggle={() => toggleSection("typography")}
          >
            <div className="idd-grid">
              <Field label="Font size (×)">
                <input
                  type="number"
                  min="0.1"
                  max="100"
                  step="0.05"
                  value={formattingStyle.fontScale ?? 1}
                  onChange={(event) => onUpdateTextStyle({
                    fontScale: Math.min(100, Math.max(0.1, toNumber(event.target.value, 1))),
                  })}
                />
              </Field>
              <Field label="Font weight">
                <select
                  value={fontWeightValue}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (next === "") {
                      onUpdateTextStyle({ fontWeight: undefined, bold: undefined });
                      return;
                    }
                    const weight = Number(next);
                    onUpdateTextStyle({ fontWeight: weight, bold: weight >= 700 });
                  }}
                >
                  <option value="">Default</option>
                  <option value="400">Regular (400)</option>
                  <option value="500">Medium (500)</option>
                  <option value="600">Semibold (600)</option>
                  <option value="700">Bold (700)</option>
                  <option value="800">Extra bold (800)</option>
                </select>
              </Field>
            </div>

            <div className="idd-fmt-toolrow" role="group" aria-label="Text style">
              <button
                type="button"
                className={`idd-btn ghost small icon ${isBold ? "is-active" : ""}`}
                aria-label="Toggle bold"
                aria-pressed={isBold}
                onClick={() => {
                  const nextWeight = isBold ? 400 : 800;
                  onUpdateTextStyle({ fontWeight: nextWeight, bold: nextWeight >= 700 });
                }}
              ><Bold size={15} /></button>
              <button
                type="button"
                className={`idd-btn ghost small icon ${formattingStyle.italic ? "is-active" : ""}`}
                aria-label="Toggle italic"
                aria-pressed={Boolean(formattingStyle.italic)}
                onClick={() => onUpdateTextStyle({ italic: !formattingStyle.italic })}
              ><Italic size={15} /></button>
              <button
                type="button"
                className={`idd-btn ghost small icon ${formattingStyle.underline ? "is-active" : ""}`}
                aria-label="Toggle underline"
                aria-pressed={Boolean(formattingStyle.underline)}
                onClick={() => onUpdateTextStyle({ underline: !formattingStyle.underline })}
              ><Underline size={15} /></button>
            </div>

            <ColorField
              label="Text color"
              value={formattingStyle.color || "#29232a"}
              onChange={(value) => onUpdateTextStyle({ color: value })}
            />

            {!capabilities.hideAlign ? (
              <Field label="Text alignment">
                <Segmented
                  label="Text alignment"
                  value={formattingStyle.align || "left"}
                  onChange={(align) => onUpdateTextStyle({ align })}
                  options={[
                    { value: "left", label: "", icon: AlignLeft },
                    { value: "center", label: "", icon: AlignCenter },
                    { value: "right", label: "", icon: AlignRight },
                  ]}
                />
              </Field>
            ) : null}
          </PanelSection>
        ) : null}

        <PanelSection
          title="Appearance"
          icon={SlidersHorizontal}
          open={openSections.appearance}
          onToggle={() => toggleSection("appearance")}
        >
          {showIconToggle || showLabelToggle ? (
            <div>
              {showIconToggle ? (
                <Toggle
                  label="Show icon"
                  checked={formattingStyle.showIcon}
                  onChange={(checked) => onUpdateTextStyle({ showIcon: checked })}
                />
              ) : null}
              {showLabelToggle ? (
                <Toggle
                  label="Show label"
                  checked={formattingStyle.showLabel}
                  onChange={(checked) => onUpdateTextStyle({ showLabel: checked })}
                />
              ) : null}
            </div>
          ) : null}

          <ColorField
            label="Background color"
            value={backgroundColorValue}
            onChange={(value) => onUpdateTextStyle({ backgroundColor: value })}
          />
          <div className="idd-fmt-inline-actions">
            <button
              type="button"
              className={`idd-btn ghost small ${formattingStyle.backgroundColor === "transparent" ? "is-active" : ""}`}
              aria-pressed={formattingStyle.backgroundColor === "transparent"}
              onClick={() => onUpdateTextStyle({ backgroundColor: "transparent" })}
            >No fill</button>
            {formattingStyle.backgroundColor ? (
              <button
                type="button"
                className="idd-btn ghost small"
                onClick={() => onUpdateTextStyle({ backgroundColor: undefined })}
              >Default fill</button>
            ) : null}
          </div>

          <div className="idd-grid">
            <Field label="Border color">
              <input
                type="color"
                value={borderColorValue}
                onChange={(event) => onUpdateTextStyle({ borderColor: event.target.value })}
              />
            </Field>
            <Field label="Border width (mm)">
              <input
                type="number"
                min="0"
                max="5"
                step="0.1"
                placeholder="Default"
                value={formattingStyle.borderWidth ?? ""}
                onChange={(event) => {
                  const raw = event.target.value;
                  onUpdateTextStyle({
                    borderWidth: raw === "" ? undefined : clampPanelValue(toNumber(raw, 0), 0, 5),
                  });
                }}
              />
            </Field>
            <Field label="Border style">
              <select
                value={formattingStyle.borderStyle || ""}
                onChange={(event) => onUpdateTextStyle({ borderStyle: event.target.value || undefined })}
              >
                <option value="">Default</option>
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="none">None</option>
              </select>
            </Field>
            <Field label="Border radius (mm)">
              <input
                type="number"
                min="0"
                max="20"
                step="0.1"
                placeholder="Default"
                value={formattingStyle.borderRadius ?? ""}
                onChange={(event) => {
                  const raw = event.target.value;
                  onUpdateTextStyle({
                    borderRadius: raw === "" ? undefined : clampPanelValue(toNumber(raw, 0), 0, 20),
                  });
                }}
              />
            </Field>
          </div>
        </PanelSection>

        {hasPosition ? (
          <PanelSection
            title="Position & Size"
            icon={Move}
            open={openSections.position}
            onToggle={() => toggleSection("position")}
          >
            <div className="idd-grid">
              <Field label={`Horizontal position (${Math.round(selectedPosition.x * 10) / 10}%)`}>
                <input
                  className="idd-range"
                  type="range"
                  min="0"
                  max={positionLimit("x")}
                  step="0.5"
                  value={selectedPosition.x}
                  onChange={(event) => onUpdateSelectedCoordinate("x", event.target.value)}
                />
              </Field>
              <Field label={`Vertical position (${Math.round(selectedPosition.y * 10) / 10}%)`}>
                <input
                  className="idd-range"
                  type="range"
                  min="0"
                  max={positionLimit("y")}
                  step="0.5"
                  value={selectedPosition.y}
                  onChange={(event) => onUpdateSelectedCoordinate("y", event.target.value)}
                />
              </Field>
              <Field label="Width (%)">
                <input
                  type="number"
                  min="3"
                  max={sizeLimit("width")}
                  step="0.5"
                  value={Math.round(selectedSize.width * 10) / 10}
                  onChange={(event) => onUpdateSelectedSize("width", event.target.value)}
                />
              </Field>
              <Field label="Height (%)">
                <input
                  type="number"
                  min="3"
                  max={sizeLimit("height")}
                  step="0.5"
                  value={Math.round(selectedSize.height * 10) / 10}
                  onChange={(event) => onUpdateSelectedSize("height", event.target.value)}
                />
              </Field>
            </div>
          </PanelSection>
        ) : null}

        <div className="idd-fmt-footer">
          {visibilityToggle ? (
            <button type="button" className="idd-btn ghost small danger" onClick={onHideField}>
              <EyeOff size={14} /> Hide field
            </button>
          ) : null}
          <button type="button" className="idd-btn ghost small" onClick={onClearTextStyle}>
            <RotateCcw size={13} /> Reset text style
          </button>
        </div>
      </div>

      {!isCompact && !minimized ? (
        <span
          className="idd-fmt-resize"
          title="Drag to resize"
          onPointerDown={startPanelResize}
        />
      ) : null}
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*  Designer                                                                  */
/* -------------------------------------------------------------------------- */
export default function IdCardDesigner({ settings, onChange, onSave, onReset, saving = false, sample = SAMPLE_CANDIDATE }) {
  const [selectedElement, setSelectedElement] = useState("name");
  const [formattingElement, setFormattingElement] = useState("name");
  const [panelOpen, setPanelOpen] = useState(false);
  const designerRef = useRef(null);
  const [tab, setTab] = useState("layout");
  const tabIndex = Math.max(0, TABS.findIndex((item) => item.key === tab));
  const update = (patch) => onChange((currentSettings) => ({
    ...currentSettings,
    ...(typeof patch === "function" ? patch(currentSettings) : patch),
    version: FALLBACK_SETTINGS.version,
  }));
  const numberInput = (key, value) => update({ [key]: value === "" ? "" : toNumber(value, settings[key]) });
  const updateCardSize = ({ width, height }) => update({
    cardWidth: Math.round(Math.min(1000, Math.max(1, width)) * 2) / 2,
    cardHeight: Math.round(Math.min(1000, Math.max(1, height)) * 2) / 2,
  });
  const ageGroups = Array.isArray(settings.ageGroups) ? settings.ageGroups : [];
  const cardWidth = Number(settings.cardWidth) || FALLBACK_SETTINGS.cardWidth;
  const cardHeight = Number(settings.cardHeight) || FALLBACK_SETTINGS.cardHeight;
  const padding = Number(settings.padding ?? FALLBACK_SETTINGS.padding) || 0;
  const canvasWidth = Math.max(1, cardWidth - padding * 2);
  const canvasHeight = Math.max(1, cardHeight - padding * 2);
  const fieldPositions = Object.fromEntries(
    Object.entries(FALLBACK_SETTINGS.fieldPositions).map(([key, fallback]) => [
      key,
      { ...fallback, ...(settings.fieldPositions?.[key] || {}) },
    ]),
  );
  const selectedPosition = fieldPositions[selectedElement] || { x: 0, y: 0 };
  const defaultSize = (key) => {
    if (key === "branding") return { width: 100, height: 25 };
    if (key === "photo") {
      return {
        width: clampPercent(((Number(settings.photoWidth) || FALLBACK_SETTINGS.photoWidth) / canvasWidth) * 100),
        height: clampPercent(((Number(settings.photoHeight) || FALLBACK_SETTINGS.photoHeight) / canvasHeight) * 100),
      };
    }
    if (key === "name") return { width: 70, height: 12 };
    if (key === "customText") return { width: 96, height: 8 };
    if (key === "footer") return { width: 100, height: 14 };
    return { width: 34, height: 10 };
  };
  const elementSize = (key) => {
    const fallback = defaultSize(key);
    const saved = settings.elementSizes?.[key];
    return {
      width: clampPercent(Number.isFinite(Number(saved?.width)) && Number(saved?.width) > 0 ? Number(saved.width) : fallback.width),
      height: clampPercent(Number.isFinite(Number(saved?.height)) && Number(saved?.height) > 0 ? Number(saved.height) : fallback.height),
    };
  };
  const selectedSize = elementSize(selectedElement);
  const positionLimit = (axis) => {
    return Math.max(0, 100 - (axis === "x" ? selectedSize.width : selectedSize.height));
  };

  const updatePosition = (key, patch) => update((currentSettings) => {
    const currentPositions = Object.fromEntries(
      Object.entries(FALLBACK_SETTINGS.fieldPositions).map(([positionKey, fallback]) => [
        positionKey,
        { ...fallback, ...(currentSettings.fieldPositions?.[positionKey] || {}) },
      ]),
    );
    return {
      fieldPositions: {
        ...currentPositions,
        [key]: { ...(currentPositions[key] || { x: 0, y: 0 }), ...patch },
      },
    };
  });

  const updateSelectedCoordinate = (axis, value) => {
    const number = value === "" ? 0 : toNumber(value, selectedPosition[axis]);
    updatePosition(selectedElement, { [axis]: Math.min(positionLimit(axis), Math.max(0, number)) });
  };

  const sizeLimit = (axis) => Math.max(3, 100 - (axis === "width" ? selectedPosition.x : selectedPosition.y));

  const updateSize = (key, patch) => {
    const current = elementSize(key);
    const next = {
      width: Math.min(Math.max(3, patch.width ?? current.width), Math.max(3, 100 - (fieldPositions[key]?.x || 0))),
      height: Math.min(Math.max(3, patch.height ?? current.height), Math.max(3, 100 - (fieldPositions[key]?.y || 0))),
    };
    if (key === "photo") {
      update({
        photoWidth: Math.round((next.width / 100) * canvasWidth * 10) / 10,
        photoHeight: Math.round((next.height / 100) * canvasHeight * 10) / 10,
      });
      return;
    }
    update({ elementSizes: { ...(settings.elementSizes || {}), [key]: next } });
  };

  const updateSelectedSize = (axis, value) => {
    const number = value === "" ? selectedSize[axis] : toNumber(value, selectedSize[axis]);
    updateSize(selectedElement, { [axis]: Math.min(sizeLimit(axis), Math.max(3, number)) });
  };

  const selectElement = (key) => {
    const nextSelected = key === "cardBadge" ? "branding" : key;
    setSelectedElement(nextSelected);
    setFormattingElement(key);
    setPanelOpen(true);
  };

  const openTextFormatting = (key) => {
    selectElement(key);
  };

  const closeFormatting = () => {
    setPanelOpen(false);
  };

  const updateTextStyle = (key, patch) => {
    update({
      textStyles: {
        ...(settings.textStyles || {}),
        [key]: { ...(settings.textStyles?.[key] || {}), ...patch },
      },
    });
  };

  const clearTextStyle = () => {
    const textStyles = Object.fromEntries(
      Object.entries(settings.textStyles || {}).filter(([key]) => key !== formattingElement),
    );
    update({ textStyles });
  };

  const formattingStyle = settings.textStyles?.[formattingElement] || {};
  const formattingLabel = POSITIONABLE_ELEMENTS.find((element) => element.key === formattingElement)?.label
    || (formattingElement === "cardBadge" ? "ID card badge" : "Text");
  const visibilitySetting = FIELD_VISIBILITY_SETTINGS[formattingElement];

  const updateGroup = (index, patch) => {
    const next = ageGroups.map((group, groupIndex) => (groupIndex === index ? { ...group, ...patch } : group));
    update({ ageGroups: next });
  };

  const removeGroup = (index) => {
    update({ ageGroups: ageGroups.filter((_, groupIndex) => groupIndex !== index) });
  };

  const addGroup = () => {
    const nextCode = String(ageGroups.length + 1).padStart(2, "0");
    update({
      ageGroups: [...ageGroups, { code: nextCode, label: "", min: 18, max: 25 }],
    });
  };

  const changeOrientation = (orientation) => {
    update({
      orientation,
      cardWidth: orientation === "portrait" ? 65 : 100,
      cardHeight: orientation === "portrait" ? 100 : 65,
    });
  };

  const bgValue = settings.bgColor === "transparent" ? "#ffffff" : settings.bgColor || "#fffaf3";
  const card = (index) => ({ "--i": index });

  /* ---- tab panes ---- */
  const layoutPane = (
    <div className="idd-pane" key="layout">
      <section className="idd-card" style={card(0)}>
        <h3>Card size</h3>
        <p>Pick a shape, then fine-tune the size. You can also drag the gold corner on the preview.</p>
        <div className="idd-grid">
          <Field label="Orientation" className="idd-span-2">
            <Segmented
              label="Orientation"
              value={settings.orientation || "landscape"}
              onChange={changeOrientation}
              options={[
                { value: "landscape", label: "Landscape", icon: RectangleHorizontal },
                { value: "portrait", label: "Portrait", icon: RectangleVertical },
              ]}
            />
          </Field>
          <Field label="Width (mm)">
            <input type="number" min="1" max="1000" step="0.5" value={settings.cardWidth} onChange={(event) => numberInput("cardWidth", event.target.value)} />
          </Field>
          <Field label="Height (mm)">
            <input type="number" min="1" max="1000" step="0.5" value={settings.cardHeight} onChange={(event) => numberInput("cardHeight", event.target.value)} />
          </Field>
          <Field label="Padding (mm)">
            <input type="number" min="0" max="20" step="0.5" value={settings.padding} onChange={(event) => numberInput("padding", event.target.value)} />
          </Field>
          <Field label="Text alignment">
            <Segmented
              label="Text alignment"
              value={settings.align || "left"}
              onChange={(align) => update({ align })}
              options={[
                { value: "left", label: "", icon: AlignLeft },
                { value: "center", label: "", icon: AlignCenter },
                { value: "right", label: "", icon: AlignRight },
              ]}
            />
          </Field>
        </div>
      </section>

      <section className="idd-card" style={card(1)}>
        <h3>Photo &amp; header</h3>
        <p>Drag the photo or logo on the preview to move it.</p>
        <Toggle label="Show organization logo and title" checked={settings.showBranding} onChange={(checked) => update({ showBranding: checked })} />
        <Toggle label="Show candidate photo" checked={settings.showPhoto} onChange={(checked) => update({ showPhoto: checked })} />
        <div className="idd-grid" style={{ marginTop: 12 }}>
          <Field label="Photo width (mm)">
            <input type="number" min="1" max="1000" step="0.5" value={settings.photoWidth} onChange={(event) => numberInput("photoWidth", event.target.value)} />
          </Field>
          <Field label="Photo height (mm)">
            <input type="number" min="1" max="1000" step="0.5" value={settings.photoHeight} onChange={(event) => numberInput("photoHeight", event.target.value)} />
          </Field>
        </div>
      </section>

      <section className="idd-card" style={card(2)}>
        <h3>Footer</h3>
        <p>The strip at the bottom of every card.</p>
        <Toggle label="Show footer" checked={settings.showFooter} onChange={(checked) => update({ showFooter: checked })} />
        <Toggle label="Show blank QR placeholder" checked={settings.showFooterQr} onChange={(checked) => update({ showFooterQr: checked })} />
        <Toggle label="Show footer hearts" checked={settings.showFooterHearts} onChange={(checked) => update({ showFooterHearts: checked })} />
        <div style={{ marginTop: 12 }}>
          <Field label="Footer text">
            <input
              type="text"
              maxLength="80"
              value={settings.footerText ?? ""}
              onChange={(event) => update({ footerText: event.target.value })}
              disabled={settings.showFooter === false}
            />
          </Field>
        </div>
      </section>
    </div>
  );

  const stylePane = (
    <div className="idd-pane" key="style">
      <section className="idd-card" style={card(0)}>
        <h3>Colors</h3>
        <p>Set the card background, border and text colors.</p>
        <div className="idd-grid">
          <ColorField label="Background" value={bgValue} onChange={(value) => update({ bgColor: value })} />
          <ColorField label="Border" value={settings.borderColor || "#d7ad55"} onChange={(value) => update({ borderColor: value })} />
          <ColorField label="Text color" value={settings.textColor || "#29232a"} onChange={(value) => update({ textColor: value })} />
        </div>
        <div style={{ marginTop: 12 }}>
          <Toggle
            label="Transparent card background"
            checked={settings.bgColor === "transparent"}
            onChange={(checked) => update({ bgColor: checked ? "transparent" : FALLBACK_SETTINGS.bgColor })}
          />
        </div>
      </section>

      <section className="idd-card" style={card(1)}>
        <h3>Typography</h3>
        <p>Click any text on the preview to bold, color or resize it.</p>
        <div className="idd-grid">
          <Field label="Font size (pt)">
            <input type="number" min="6" max="40" step="0.5" value={settings.fontSize} onChange={(event) => numberInput("fontSize", event.target.value)} />
          </Field>
          <Field label="Font family">
            <input type="text" value={settings.fontFamily || ""} onChange={(event) => update({ fontFamily: event.target.value })} />
          </Field>
        </div>
      </section>
    </div>
  );

  const contentPane = (
    <div className="idd-pane" key="content">
      <section className="idd-card" style={card(0)}>
        <h3>Visible fields</h3>
        <p>Choose what appears on each ID card.</p>
        <div className="idd-switch-grid">
          <Toggle label="Name" checked={settings.showName} onChange={(checked) => update({ showName: checked })} />
          <Toggle label="ID No. (Unique ID)" checked={settings.showUniqueId} onChange={(checked) => update({ showUniqueId: checked })} />
          <Toggle label="Mobile" checked={settings.showMobile} onChange={(checked) => update({ showMobile: checked })} />
          <Toggle label="Date of birth" checked={settings.showDob} onChange={(checked) => update({ showDob: checked })} />
          <Toggle label="Age group" checked={settings.showAgeGroup} onChange={(checked) => update({ showAgeGroup: checked })} />
          <Toggle label="Gender" checked={settings.showGender} onChange={(checked) => update({ showGender: checked })} />
          <Toggle label="Registration no." checked={settings.showRegistrationNumber} onChange={(checked) => update({ showRegistrationNumber: checked })} />
          <Toggle label="City" checked={settings.showCity} onChange={(checked) => update({ showCity: checked })} />
          <Toggle label="Melava campaign" checked={settings.showCampaign} onChange={(checked) => update({ showCampaign: checked })} />
        </div>
      </section>

      <section className="idd-card" style={card(1)}>
        <h3>Custom text</h3>
        <p>Add an optional line of your own to the card.</p>
        <Toggle label="Show custom text" checked={settings.showCustomText} onChange={(checked) => update({ showCustomText: checked })} />
        <div style={{ marginTop: 12 }}>
          <Field label="Text">
            <input type="text" maxLength="200" placeholder="Optional footer or header text" value={settings.customText || ""} onChange={(event) => update({ customText: event.target.value })} />
          </Field>
        </div>
      </section>
    </div>
  );

  const agesPane = (
    <div className="idd-pane" key="ages">
      <section className="idd-card" style={card(0)}>
        <div className="idd-card-head">
          <div>
            <h3>Age group codes</h3>
            <p>Used automatically for each candidate based on age. Serial numbers continue per code.</p>
          </div>
          <button type="button" className="idd-btn ghost small" onClick={addGroup}>
            <Plus size={14} /> Add group
          </button>
        </div>
        <div className="idd-age-list">
          {ageGroups.map((group, index) => (
            <div className="idd-age" key={`${group.code}-${index}`} style={{ "--i": Math.min(index, 8) }}>
              <Field label="Code">
                <input type="text" maxLength="10" value={group.code} onChange={(event) => updateGroup(index, { code: event.target.value })} />
              </Field>
              <Field label="Label">
                <input type="text" maxLength="30" value={group.label || ""} onChange={(event) => updateGroup(index, { label: event.target.value })} />
              </Field>
              <Field label="Min age">
                <input type="number" min="1" max="120" value={group.min} onChange={(event) => updateGroup(index, { min: event.target.value === "" ? "" : toNumber(event.target.value, group.min) })} />
              </Field>
              <Field label="Max age">
                <input type="number" min="1" max="120" value={group.max} onChange={(event) => updateGroup(index, { max: event.target.value === "" ? "" : toNumber(event.target.value, group.max) })} />
              </Field>
              <button
                type="button"
                className="idd-btn ghost danger icon"
                onClick={() => removeGroup(index)}
                aria-label={`Remove age group ${group.code}`}
                disabled={ageGroups.length <= 1}
                style={{ height: 40, width: 40 }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {!ageGroups.length ? <p className="idd-empty">Add at least one age group before assigning IDs.</p> : null}
        </div>
      </section>
    </div>
  );

  const panes = { layout: layoutPane, style: stylePane, content: contentPane, ages: agesPane };

  return (
    <div className="idd idc-designer" ref={designerRef}>
      <style>{DESIGNER_CSS}</style>

      <section className="idd-panel">
        <div className="idd-head">
          <div>
            <h2>Card settings</h2>
            <p>Configure the ID card layout. Changes preview instantly.</p>
          </div>
          <button type="button" className="idd-btn ghost small" onClick={onReset} disabled={saving}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div className="idd-tabs" role="tablist" style={{ "--idd-tab": tabIndex }}>
          <span className="idd-tab-indicator" aria-hidden="true" />
          {TABS.map((item) => (
            <button
              type="button"
              role="tab"
              key={item.key}
              aria-selected={tab === item.key}
              className={`idd-tab ${tab === item.key ? "is-active" : ""}`}
              onClick={() => setTab(item.key)}
            >
              <item.icon size={16} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="idd-body">{panes[tab]}</div>

        <div className="idd-savebar">
          <small>Save the design to apply it to all cards.</small>
          <button type="button" className="idd-btn" onClick={onSave} disabled={saving}>
            {saving ? <LoaderCircle size={16} className="idd-spin" /> : <Save size={16} />}
            {saving ? "Saving..." : "Save design"}
          </button>
        </div>
      </section>

      <aside className="idd-aside">
        <div className="idd-preview">
          <div className="idd-head">
            <div>
              <h2>Live preview</h2>
              <p>Sample candidate</p>
            </div>
            <span className="idd-size-pill">{cardWidth} × {cardHeight} mm</span>
          </div>
          <div className="idd-preview-body">
            <div className="idc-preview-stage">
              <IdCardPreview
                settings={settings}
                candidate={sample}
                editable
                selectedElement={selectedElement}
                onSelectElement={selectElement}
                onPositionChange={updatePosition}
                onSizeChange={updateSize}
                onCardSizeChange={updateCardSize}
                onEditText={openTextFormatting}
              />
            </div>

            <div className="idd-selected">
              <Field label="Selected item">
                <select value={selectedElement} onChange={(event) => selectElement(event.target.value)}>
                  {POSITIONABLE_ELEMENTS.map((element) => (
                    <option value={element.key} key={element.key}>{element.label}</option>
                  ))}
                </select>
              </Field>
              <div className="idd-grid">
                <Field label={`Horizontal position (${Math.round(selectedPosition.x * 10) / 10}%)`}>
                  <input className="idd-range" type="range" min="0" max={positionLimit("x")} step="0.5" value={selectedPosition.x} onChange={(event) => updateSelectedCoordinate("x", event.target.value)} />
                </Field>
                <Field label={`Vertical position (${Math.round(selectedPosition.y * 10) / 10}%)`}>
                  <input className="idd-range" type="range" min="0" max={positionLimit("y")} step="0.5" value={selectedPosition.y} onChange={(event) => updateSelectedCoordinate("y", event.target.value)} />
                </Field>
                <Field label="Width (%)">
                  <input
                    type="number"
                    min="3"
                    max={sizeLimit("width")}
                    step="0.5"
                    value={Math.round(selectedSize.width * 10) / 10}
                    onChange={(event) => updateSelectedSize("width", event.target.value)}
                  />
                </Field>
                <Field label="Height (%)">
                  <input
                    type="number"
                    min="3"
                    max={sizeLimit("height")}
                    step="0.5"
                    value={Math.round(selectedSize.height * 10) / 10}
                    onChange={(event) => updateSelectedSize("height", event.target.value)}
                  />
                </Field>
              </div>
            </div>

            <p className="idd-hint">
              Drag the card's gold corner handle to resize it. Select an item to move, resize or edit it in the floating properties panel.
            </p>
          </div>
        </div>
      </aside>

      {panelOpen ? (
        <FloatingFieldPanel
          anchorKey={formattingElement}
          label={formattingLabel}
          formattingStyle={formattingStyle}
          settings={settings}
          selectedPosition={selectedPosition}
          selectedSize={selectedSize}
          positionLimit={positionLimit}
          sizeLimit={sizeLimit}
          visibilitySetting={visibilitySetting}
          designerRef={designerRef}
          onClose={closeFormatting}
          onUpdateTextStyle={(patch) => updateTextStyle(formattingElement, patch)}
          onClearTextStyle={clearTextStyle}
          onHideField={() => {
            if (visibilitySetting) update({ [visibilitySetting]: false });
            closeFormatting();
          }}
          onUpdateSelectedCoordinate={updateSelectedCoordinate}
          onUpdateSelectedSize={updateSelectedSize}
        />
      ) : null}
    </div>
  );
}