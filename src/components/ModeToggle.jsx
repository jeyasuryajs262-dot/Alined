// src/components/ModeToggle.jsx
import React from 'react';
import useGeometryStore from '../stores/geometryStore';

export default function ModeToggle() {
  const { viewMode, setViewMode } = useGeometryStore();

  return (
    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white rounded-full shadow-lg border border-gray-200 p-1 flex z-10">
      <button
        onClick={() => setViewMode('ALINE')}
        className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
          viewMode === 'ALINE'
            ? 'bg-gray-900 text-white'
            : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        ALINE
      </button>
      <button
        onClick={() => setViewMode('DEFINE')}
        className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${
          viewMode === 'DEFINE'
            ? 'bg-gray-900 text-white'
            : 'text-gray-600 hover:text-gray-900'
        }`}
      >
        DEFINE
      </button>
    </div>
  );
}