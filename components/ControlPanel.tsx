
import React from 'react';
import { ViewConfig } from '../types';

interface ControlPanelProps {
  config: ViewConfig;
  onChange: (config: ViewConfig) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onGenerate: () => void;
  onAddArrows: () => void;
  onRemoveArrows: () => void;
  onExportPNG: () => void;
  onExportSVG: () => void;
  isProcessing: boolean;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  config,
  onChange,
  onFileUpload,
  onGenerate,
  onAddArrows,
  onRemoveArrows,
  onExportPNG,
  onExportSVG,
  isProcessing
}) => {
  const updateConfig = (key: keyof ViewConfig, value: any) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <div className="w-80 bg-slate-900/95 border-l border-white/5 h-screen overflow-y-auto p-7 space-y-8 flex-shrink-0 custom-scrollbar relative backdrop-blur-3xl shadow-2xl">
      {isProcessing && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center cursor-wait">
          <div className="flex flex-col items-center space-y-4">
             <div className="w-12 h-12 border-2 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
             <span className="text-sky-400 font-black tracking-[0.3em] text-[10px] uppercase">Processing Geometry</span>
          </div>
        </div>
      )}

      <header className="flex items-center space-x-3 pb-2 border-b border-white/5">
        <div className="w-10 h-10 bg-gradient-to-br from-sky-400 to-indigo-600 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.3)]">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <h1 className="text-lg font-black text-slate-100 tracking-tighter leading-none">GridPath</h1>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Studio v1.2</p>
        </div>
      </header>
      
      <section className="space-y-4">
        <h2 className="text-[10px] font-black uppercase text-slate-500 tracking-[0.25em]">01 Source</h2>
        <div className="relative group">
          <input type="file" accept="image/*" onChange={onFileUpload} className="hidden" id="file-upload" />
          <label htmlFor="file-upload" className="flex flex-col items-center justify-center w-full px-4 py-6 border border-white/5 bg-slate-800/30 rounded-2xl cursor-pointer hover:bg-slate-800/60 hover:border-sky-500/50 transition-all text-slate-500 group-hover:text-slate-300">
            <svg className="w-5 h-5 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
            <span className="text-[10px] font-bold uppercase tracking-widest">Import Color Map</span>
          </label>
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-[10px] font-black uppercase text-slate-500 tracking-[0.25em]">02 Algorithm</h2>
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 tracking-wider">
              <span>Grid Size</span>
              <span className="text-sky-400">{config.gridX}px</span>
            </div>
            <input type="range" min="20" max="250" value={config.gridX} onChange={(e) => updateConfig('gridX', parseInt(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 tracking-wider">
              <span>Smoothness</span>
              <span className="text-sky-400">{(config.smoothness * 100).toFixed(0)}%</span>
            </div>
            <input type="range" min="0" max="1.0" step="0.05" value={config.smoothness} onChange={(e) => updateConfig('smoothness', parseFloat(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 tracking-wider">
              <span>Thickness</span>
              <span className="text-sky-400">{(config.lineWidth * 100).toFixed(0)}%</span>
            </div>
            <input type="range" min="0.1" max="1.0" step="0.05" value={config.lineWidth} onChange={(e) => updateConfig('lineWidth', parseFloat(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500" />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between cursor-pointer group">
              <span className="text-[10px] font-bold text-slate-400 group-hover:text-white transition-colors uppercase tracking-widest">Max Path Length</span>
              <div className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={config.preferLongPaths} onChange={(e) => updateConfig('preferLongPaths', e.target.checked)} className="sr-only peer" />
                <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-500"></div>
              </div>
            </label>
            <p className="text-[8px] text-slate-500 uppercase tracking-widest">Overrides break probability for continuous paths</p>
          </div>

          <button onClick={onGenerate} className="w-full bg-sky-600 hover:bg-sky-500 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl shadow-sky-900/20 active:scale-[0.98]">
            Process Paths
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[10px] font-black uppercase text-amber-500 tracking-[0.25em]">Manual Edit</h2>
        <div className="p-5 bg-slate-800/30 rounded-2xl border border-white/5 space-y-4">
          <label className="flex items-center justify-between cursor-pointer group">
            <span className="text-xs font-bold text-slate-400 group-hover:text-white transition-colors uppercase tracking-widest">Draw Mode</span>
            <div className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={config.editMode} onChange={(e) => updateConfig('editMode', e.target.checked)} className="sr-only peer" />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
            </div>
          </label>
          {config.editMode && (
            <div className="text-[9px] text-slate-500 leading-relaxed font-bold uppercase tracking-wider space-y-1">
              <p>• Drag from existing path to extend</p>
              <p>• SHIFT + Drag to erase</p>
              <p className="text-amber-600 opacity-80">!! Colors restricted to map source</p>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-[10px] font-black uppercase text-slate-500 tracking-[0.25em]">03 Details</h2>
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 tracking-wider">
              <span>Tip Intensity</span>
              <span className="text-sky-400">{config.arrowSize}x</span>
            </div>
            <input type="range" min="0.5" max="3" step="0.1" value={config.arrowSize} onChange={(e) => updateConfig('arrowSize', parseFloat(e.target.value))} className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={onAddArrows} className="bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-black uppercase tracking-widest py-3.5 rounded-xl border border-white/5 transition-all">Add Tips</button>
            <button onClick={onRemoveArrows} className="bg-slate-800 hover:bg-slate-700 text-slate-500 text-[10px] font-black uppercase tracking-widest py-3.5 rounded-xl border border-white/5 transition-all">Reset</button>
          </div>
        </div>
      </section>

      <section className="space-y-4 pt-4 border-t border-white/5">
        <h2 className="text-[10px] font-black uppercase text-slate-500 tracking-[0.25em]">Export</h2>
        <div className="grid grid-cols-2 gap-4">
          <button onClick={onExportPNG} className="bg-white text-slate-900 font-black py-4 rounded-2xl text-[10px] uppercase tracking-widest transition-all hover:bg-slate-200 active:scale-95 shadow-2xl">PNG 1X</button>
          <button onClick={onExportSVG} className="bg-white text-slate-900 font-black py-4 rounded-2xl text-[10px] uppercase tracking-widest transition-all hover:bg-slate-200 active:scale-95 shadow-2xl">SVG Pro</button>
        </div>
      </section>

      <footer className="pt-10 pb-4 text-center">
        <p className="text-[8px] text-slate-600 font-black uppercase tracking-[0.4em]">Designed for Creative Engineers</p>
      </footer>
    </div>
  );
};

export default ControlPanel;
