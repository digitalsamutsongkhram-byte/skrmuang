/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Map as MapIcon,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { CAMPUS_LOCATIONS, CampusLocation, SCHOOL_TITLE } from './data/locations';
import { ProjectedLabel, SchoolMapScene } from './scene/SchoolMapScene';

type MenuFilter = 'all' | 'tambon' | 'campus';

function formatThaiTime(hours: number): string {
  const normalized = ((hours % 24) + 24) % 24;
  const hh = Math.floor(normalized);
  const mm = Math.round((normalized - hh) * 60);
  const finalH = mm === 60 ? (hh + 1) % 24 : hh;
  const finalM = mm === 60 ? 0 : mm;
  return `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')} น.`;
}

function getTimePeriodLabel(hours: number): { label: string; isNight: boolean } {
  if (hours >= 5.5 && hours < 8.5) return { label: 'ยามเช้า', isNight: false };
  if (hours >= 8.5 && hours < 16.5) return { label: 'กลางวัน', isNight: false };
  if (hours >= 16.5 && hours < 19.0) return { label: 'ยามเย็น', isNight: false };
  return { label: 'กลางคืน · เปิดไฟอาคารและถนน', isNight: true };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SchoolMapScene | null>(null);
  const labelNodesRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const [selectedId, setSelectedId] = useState<string>('overview');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5);
  const [menuOpen, setMenuOpen] = useState<boolean>(true);
  const [menuFilter, setMenuFilter] = useState<MenuFilter>('all');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showRefMap, setShowRefMap] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const labelLocations = useMemo(
    () => CAMPUS_LOCATIONS.filter((loc) => loc.id !== 'overview'),
    [],
  );

  const filteredMenuLocations = useMemo(() => {
    if (menuFilter === 'all') return CAMPUS_LOCATIONS;
    if (menuFilter === 'tambon') {
      return CAMPUS_LOCATIONS.filter((l) => l.category === 'tambon');
    }
    return CAMPUS_LOCATIONS.filter((l) => l.category === 'campus');
  }, [menuFilter]);

  const selectedLocation: CampusLocation = useMemo(
    () => CAMPUS_LOCATIONS.find((l) => l.id === selectedId) || CAMPUS_LOCATIONS[0],
    [selectedId],
  );

  const { label: periodLabel, isNight } = useMemo(
    () => getTimePeriodLabel(timeOfDay),
    [timeOfDay],
  );

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const mapScene = new SchoolMapScene(container, {
      onSelectLocation: (locId) => {
        setSelectedId(locId);
      },
      onHoverLocation: (locId) => {
        setHoveredId(locId);
      },
      onUpdateLabels: (projected: ProjectedLabel[]) => {
        for (const item of projected) {
          const el = labelNodesRef.current[item.id];
          if (!el) continue;
          if (!item.visible) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const scale = Math.max(0.76, Math.min(1.04, 58 / Math.max(item.distance, 24)));
          el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        }
      },
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });

    sceneRef.current = mapScene;

    return () => {
      mapScene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync time-of-day slider with 3D scene lighting
  useEffect(() => {
    sceneRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  const handleSelect = (locId: string) => {
    setSelectedId(locId);
    sceneRef.current?.flyToLocation(locId);
  };

  const handleStepLocation = (dir: -1 | 1) => {
    const idx = CAMPUS_LOCATIONS.findIndex((l) => l.id === selectedId);
    const nextIdx = (idx + dir + CAMPUS_LOCATIONS.length) % CAMPUS_LOCATIONS.length;
    handleSelect(CAMPUS_LOCATIONS[nextIdx].id);
  };

  // Surface colors adapt cleanly to day/night without backdrop-filter
  const panelSurface = isNight
    ? 'bg-slate-900/95 text-slate-100 border-slate-700/90'
    : 'bg-white/95 text-slate-900 border-slate-200';
  const mutedText = isNight ? 'text-slate-300' : 'text-slate-600';
  const subtleDivider = isNight ? 'border-slate-800' : 'border-slate-200/80';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-200">
      {/* Dedicated Three.js Canvas Mount (isolated from React HUD nodes) */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="แผนที่โรงเรียน 3 มิติ"
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 p-6 text-white">
          <div className="max-w-md rounded-2xl border border-slate-700 bg-slate-800 p-6 text-center shadow-2xl">
            <h2 className="font-display text-lg font-semibold">กำลังกู้คืนระบบแสดงผล 3 มิติ</h2>
            <p className="mt-2 text-sm text-slate-300">
              กราฟิก 3 มิติหยุดชั่วคราว กรุณารอสักครู่หรือรีเฟรชหน้าเว็บ
            </p>
          </div>
        </div>
      )}

      {/* Floating 3D Thai Building Labels */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {labelLocations.map((loc) => {
            const isSelected = selectedId === loc.id;
            const isHovered = hoveredId === loc.id;
            return (
              <button
                key={loc.id}
                ref={(node) => {
                  labelNodesRef.current[loc.id] = node;
                }}
                type="button"
                onClick={() => handleSelect(loc.id)}
                onMouseEnter={() => setHoveredId(loc.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  transform: 'translate3d(-9999px, -9999px, 0)',
                  opacity: 0,
                  zIndex: isSelected ? 30 : isHovered ? 25 : 15,
                }}
                className={`pointer-events-auto absolute left-0 top-0 flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold shadow-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sky-500 whitespace-nowrap ${
                  isSelected
                    ? 'border-amber-400 bg-sky-700 text-white shadow-lg'
                    : isNight
                      ? 'border-slate-600 bg-slate-900/92 text-slate-100 hover:border-sky-400 hover:bg-slate-800'
                      : 'border-slate-300 bg-white/95 text-slate-800 hover:border-sky-500 hover:bg-sky-50'
                }`}
              >
                {loc.number !== undefined && (
                  <span
                    className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-md px-1 text-[11px] font-bold text-white"
                    style={{ backgroundColor: loc.accentColor }}
                  >
                    {loc.number}
                  </span>
                )}
                <span>{loc.shortName.replace(/^\d+\.\s*/, '')}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Top Header Bar */}
      <header className="pointer-events-none absolute left-4 right-4 top-3 z-20 flex flex-wrap items-center justify-between gap-3">
        <div
          className={`pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-2.5 shadow-lg transition-colors ${panelSurface}`}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-400/80 bg-white p-0.5 shadow-sm">
            <img
              src="/assets/aistudio/logo__1__ccf25902.png"
              alt="ตรากรมส่งเสริมการเรียนรู้"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="font-display truncate text-sm font-bold tracking-tight sm:text-base">
              {SCHOOL_TITLE}
            </h1>
            <p className={`text-xs ${mutedText}`}>
              แผนที่ 3 มิติแบบโต้ตอบ · 11 ศูนย์การเรียนรู้ระดับตำบล
            </p>
          </div>
        </div>

        <div
          className={`pointer-events-auto flex items-center gap-1.5 rounded-2xl border p-1.5 shadow-lg transition-colors ${panelSurface}`}
        >
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedId === 'overview'
                ? 'bg-sky-600 text-white'
                : isNight
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>มุมมองรวม</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isNight ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{showLabels ? 'ซ่อนป้ายชื่อ' : 'แสดงป้ายชื่อ'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRefMap((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              showRefMap
                ? 'bg-amber-500 text-white'
                : isNight
                  ? 'text-slate-200 hover:bg-slate-800'
                  : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>แผนที่อ้างอิง</span>
          </button>
        </div>
      </header>

      {/* Left Sidebar: Building & Tambon Navigation Menu */}
      <aside className="pointer-events-none absolute bottom-4 left-4 top-20 z-20 flex items-start">
        {menuOpen ? (
          <div
            className={`pointer-events-auto flex max-h-full w-72 flex-col overflow-hidden rounded-2xl border shadow-xl transition-colors ${panelSurface}`}
          >
            <div className={`flex items-center justify-between border-b px-4 py-3 ${subtleDivider}`}>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-sky-600" />
                <span className="font-display text-sm font-bold">สถานที่และศูนย์ตำบล</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                title="ซ่อนเมนูด้านซ้าย"
                className={`rounded-lg p-1.5 transition-colors ${
                  isNight ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                }`}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            {/* Filter Segmented Control */}
            <div className={`border-b p-2 ${subtleDivider}`}>
              <div
                className={`grid grid-cols-3 gap-1 rounded-xl p-1 text-xs font-semibold ${
                  isNight ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setMenuFilter('all')}
                  className={`rounded-lg py-1.5 transition-colors whitespace-nowrap ${
                    menuFilter === 'all'
                      ? isNight
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-white text-slate-900 shadow-sm'
                      : mutedText
                  }`}
                >
                  ทั้งหมด ({CAMPUS_LOCATIONS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMenuFilter('tambon')}
                  className={`rounded-lg py-1.5 transition-colors whitespace-nowrap ${
                    menuFilter === 'tambon'
                      ? isNight
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-white text-slate-900 shadow-sm'
                      : mutedText
                  }`}
                >
                  11 ตำบล
                </button>
                <button
                  type="button"
                  onClick={() => setMenuFilter('campus')}
                  className={`rounded-lg py-1.5 transition-colors whitespace-nowrap ${
                    menuFilter === 'campus'
                      ? isNight
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-white text-slate-900 shadow-sm'
                      : mutedText
                  }`}
                >
                  โซนอาคาร
                </button>
              </div>
            </div>

            {/* Scrollable Location List */}
            <div className="custom-scroll flex-1 space-y-1 overflow-y-auto p-2">
              {filteredMenuLocations.map((loc) => {
                const active = selectedId === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => handleSelect(loc.id)}
                    onMouseEnter={() => setHoveredId(loc.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'bg-sky-600 text-white shadow-sm'
                        : isNight
                          ? 'hover:bg-slate-800 text-slate-100'
                          : 'hover:bg-sky-50 text-slate-800'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                      style={{
                        backgroundColor: active ? 'rgba(255,255,255,0.25)' : loc.accentColor,
                      }}
                    >
                      {loc.number !== undefined ? loc.number : <Compass className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">{loc.shortName}</div>
                      <div
                        className={`truncate text-[11px] ${
                          active ? 'text-sky-100' : mutedText
                        }`}
                      >
                        {loc.zoneLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={`pointer-events-auto flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold shadow-lg transition-colors ${panelSurface}`}
          >
            <PanelLeftOpen className="h-4 w-4 text-sky-600" />
            <span>เปิดเมนูอาคาร</span>
          </button>
        )}
      </aside>

      {/* Right Control Panel: Day / Night Time Slider */}
      <aside className="pointer-events-none absolute right-4 top-20 z-20 flex flex-col items-end gap-3">
        <div
          className={`pointer-events-auto w-60 rounded-2xl border p-4 shadow-xl transition-colors ${panelSurface}`}
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-bold">เวลา กลางวัน / กลางคืน</span>
            <span className="font-mono-nums text-xs font-semibold text-sky-600">
              {formatThaiTime(timeOfDay)}
            </span>
          </div>

          <div className={`mt-1 flex items-center gap-1.5 text-xs ${mutedText}`}>
            {isNight ? (
              <Moon className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-amber-500" />
            )}
            <span>{periodLabel}</span>
          </div>

          {/* Interactive Time Slider */}
          <div className="mt-3">
            <input
              type="range"
              min={0}
              max={24}
              step={0.25}
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
              aria-label="แถบปรับเวลากลางวันและกลางคืน"
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gradient-to-r from-indigo-950 via-sky-400 to-indigo-950 accent-amber-500"
            />
            <div className={`mt-1.5 flex justify-between text-[10px] font-mono-nums ${mutedText}`}>
              <span>00:00</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
              <span>24:00</span>
            </div>
          </div>

          {/* Quick Day/Night Presets */}
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setTimeOfDay(7.5)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[11px] font-medium transition-colors ${
                timeOfDay >= 6 && timeOfDay < 9.5
                  ? 'border-amber-400 bg-amber-500/15 text-amber-600'
                  : isNight
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Sunrise className="h-3.5 w-3.5" />
              <span>เช้า</span>
            </button>
            <button
              type="button"
              onClick={() => setTimeOfDay(12)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[11px] font-medium transition-colors ${
                timeOfDay >= 9.5 && timeOfDay < 16
                  ? 'border-sky-500 bg-sky-500/15 text-sky-600'
                  : isNight
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>กลางวัน</span>
            </button>
            <button
              type="button"
              onClick={() => setTimeOfDay(17.75)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[11px] font-medium transition-colors ${
                timeOfDay >= 16 && timeOfDay < 19
                  ? 'border-orange-500 bg-orange-500/15 text-orange-500'
                  : isNight
                    ? 'border-slate-700 hover:bg-slate-800'
                    : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Sunset className="h-3.5 w-3.5" />
              <span>เย็น</span>
            </button>
            <button
              type="button"
              onClick={() => setTimeOfDay(21)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[11px] font-medium transition-colors ${
                isNight
                  ? 'border-indigo-400 bg-indigo-500/25 text-indigo-300'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>กลางคืน</span>
            </button>
          </div>
        </div>

        {/* Reference Map Overlay Card (when toggled) */}
        {showRefMap && (
          <div
            className={`pointer-events-auto w-60 overflow-hidden rounded-2xl border p-3 shadow-xl transition-colors ${panelSurface}`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-xs font-bold">แผนที่อ้างอิง (1–11 ตำบล)</span>
              <button
                type="button"
                onClick={() => setShowRefMap(false)}
                className="rounded-md p-0.5 hover:bg-slate-500/15"
                aria-label="ปิดแผนที่อ้างอิง"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-amber-50">
              <img
                src="/assets/aistudio/Tambon_7501_efc0dcd8.png"
                alt="แผนที่อ้างอิงตำแหน่งตำบล 1-11 อำเภอเมืองสมุทรสงคราม"
                referrerPolicy="no-referrer"
                className="h-auto w-full object-contain"
              />
            </div>
            <p className={`mt-2 text-[11px] leading-relaxed ${mutedText}`}>
              ตำแหน่งศูนย์การเรียนรู้ 1–11 ในฉาก 3 มิติจัดวางตามผังภูมิศาสตร์จริงจากแผนที่นี้
            </p>
          </div>
        )}
      </aside>

      {/* Bottom Selected Building Detail Card + Controls Hint */}
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-20 flex flex-col items-center gap-2">
        {selectedLocation.id !== 'overview' ? (
          <div
            className={`pointer-events-auto w-full max-w-lg rounded-2xl border p-4 shadow-xl transition-colors ${panelSurface}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                  style={{ backgroundColor: selectedLocation.accentColor }}
                >
                  {selectedLocation.number ?? <Building2 className="h-4 w-4" />}
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold sm:text-base">
                    {selectedLocation.name}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    {selectedLocation.zoneLabel} ·{' '}
                    {selectedLocation.category === 'tambon'
                      ? 'ศูนย์การเรียนรู้ระดับตำบล'
                      : 'พื้นที่ส่วนกลางสถานศึกษา'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepLocation(-1)}
                  title="สถานที่ก่อนหน้า"
                  className={`rounded-lg border p-1.5 transition-colors ${
                    isNight ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepLocation(1)}
                  title="สถานที่ถัดไป"
                  className={`rounded-lg border p-1.5 transition-colors ${
                    isNight ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelect('overview')}
                  title="กลับสู่มุมมองรวม"
                  className={`rounded-lg border p-1.5 transition-colors ${
                    isNight ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <p className={`mt-2.5 text-xs leading-relaxed sm:text-sm ${mutedText}`}>
              {selectedLocation.description}
            </p>

            <div className={`mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-2 text-xs ${subtleDivider} ${mutedText}`}>
              {selectedLocation.highlights.map((item, idx) => (
                <React.Fragment key={item}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        ) : (
          <div
            className={`pointer-events-auto rounded-xl border px-4 py-2 text-xs shadow-md transition-colors ${panelSurface}`}
          >
            ลากเพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูมเข้า-ออก · คลิกขวาเพื่อเลื่อนมุมมอง · คลิกป้ายชื่อหรือตัวอาคารเพื่อเข้าไปดูใกล้ๆ
          </div>
        )}
      </div>
    </div>
  );
}
