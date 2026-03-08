// src/App.jsx
import React, { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import AlignCanvas from './components/AlignCanvas';
import DefineViews from './components/DefineViews';
import MinimalToolbar from './components/MinimalToolbar';
import ModeToggle from './components/ModeToggle';
import UnitSelector from './components/UnitSelector';
import useGeometryStore from './stores/geometryStore';
import { exportGeometryToDXF } from './utils/cadExport';

export default function App() {
  const { 
    walls, doors, windows, generics, 
    preferredUnit, setPreferredUnit,
    viewMode 
  } = useGeometryStore();
  
  const [showUnitSelector, setShowUnitSelector] = useState(false);

  useEffect(() => {
    if (!preferredUnit) {
      setShowUnitSelector(true);
    }
  }, [preferredUnit]);

  const handleUnitSelect = (unit) => {
    setPreferredUnit(unit);
    setShowUnitSelector(false);
  };

  const handleExport = () => {
    const hasElements = walls.length > 0 || doors.length > 0 || windows.length > 0 || generics.length > 0;
    if (!hasElements) {
      alert('Please draw at least one line before exporting');
      return;
    }
    exportGeometryToDXF(walls, doors, windows, generics);
  };

  return (
    <div className="w-screen h-screen bg-white flex flex-col overflow-hidden">
      {showUnitSelector && <UnitSelector onSelect={handleUnitSelect} />}

      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
        <h1 className="text-2xl font-light tracking-wide text-gray-900">ALINED</h1>
        <div className="flex items-center gap-4">
          {preferredUnit && (
            <button
              onClick={() => setShowUnitSelector(true)}
              className="text-sm text-gray-600 hover:text-gray-900 px-3 py-1 border border-gray-300 rounded-full"
            >
              {preferredUnit === 'feet' ? 'Feet & Inches' : 
               preferredUnit === 'meters' ? 'Meters' : 'Millimeters'}
            </button>
          )}
          
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:text-gray-900 transition-colors"
          >
            <Download size={20} />
            <span className="font-medium">Export DXF</span>
          </button>
        </div>
      </header>

      <div className="flex-1 relative">
        {viewMode === 'ALINE' ? (
          <>
            <AlignCanvas />
            <MinimalToolbar />
          </>
        ) : (
          <DefineViews />
        )}
        
        <ModeToggle />
      </div>
    </div>
  );
}