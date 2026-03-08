// src/components/HandwritingCanvas.jsx - Handwriting Recognition for Measurements
import React, { useRef, useState, useEffect } from 'react';
import { X } from 'lucide-react';
import useGeometryStore from '../stores/geometryStore';
import { detectHandwrittenMeasurement } from '../utils/handwritingDetector';

export default function HandwritingCanvas({ onClose, nearestLine, lineType }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokes, setStrokes] = useState([]);
  const [currentStroke, setCurrentStroke] = useState([]);
  const [detectedText, setDetectedText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const { updateElementMeasurement } = useGeometryStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    
    canvas.width = rect.width;
    canvas.height = rect.height;

    // Clear and setup canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 1;
    const gridSize = 20;
    
    for (let x = 0; x < canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    
    for (let y = 0; y < canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Redraw all strokes
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    strokes.forEach(stroke => {
      if (stroke.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      stroke.forEach(point => ctx.lineTo(point.x, point.y));
      ctx.stroke();
    });

    // Draw current stroke
    if (currentStroke.length > 0) {
      ctx.beginPath();
      ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
      currentStroke.forEach(point => ctx.lineTo(point.x, point.y));
      ctx.stroke();
    }
  }, [strokes, currentStroke]);

  const getCanvasPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const handleStart = (e) => {
    e.preventDefault();
    setIsDrawing(true);
    const point = getCanvasPoint(e);
    setCurrentStroke([point]);
  };

  const handleMove = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const point = getCanvasPoint(e);
    setCurrentStroke(prev => [...prev, point]);
  };

  const handleEnd = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    
    if (currentStroke.length > 0) {
      setStrokes(prev => [...prev, currentStroke]);
    }
    setCurrentStroke([]);
    setIsDrawing(false);
  };

  const handleClear = () => {
    setStrokes([]);
    setCurrentStroke([]);
    setDetectedText('');
  };

  const handleRecognize = async () => {
    if (strokes.length === 0) {
      alert('Please write a measurement first');
      return;
    }

    setIsProcessing(true);

    try {
      // Get canvas image data
      const canvas = canvasRef.current;
      const imageData = canvas.toDataURL('image/png');

      // Detect handwritten text
      const result = await detectHandwrittenMeasurement(imageData);
      
      if (result.success && result.measurement) {
        setDetectedText(result.text);
        
        // Update the nearest line with this measurement
        if (nearestLine && lineType) {
          updateElementMeasurement(lineType, nearestLine.id, result.measurement);
          
          // Close after 1 second to show success
          setTimeout(() => {
            onClose();
          }, 1000);
        }
      } else {
        alert('Could not recognize measurement. Try writing more clearly.');
      }
    } catch (error) {
      console.error('Handwriting recognition error:', error);
      alert('Error recognizing handwriting. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-[90%] max-w-2xl p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold">Write Measurement</h3>
            <p className="text-sm text-gray-500">
              Write a number like "10'", "3000mm", or "5m"
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Canvas */}
        <div className="border-2 border-gray-200 rounded-lg mb-4">
          <canvas
            ref={canvasRef}
            className="w-full touch-none cursor-crosshair"
            style={{ height: '300px', touchAction: 'none' }}
            onMouseDown={handleStart}
            onMouseMove={handleMove}
            onMouseUp={handleEnd}
            onMouseLeave={handleEnd}
            onTouchStart={handleStart}
            onTouchMove={handleMove}
            onTouchEnd={handleEnd}
          />
        </div>

        {/* Detected Text Display */}
        {detectedText && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-800">
              <strong>Detected:</strong> {detectedText}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={handleClear}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Clear
          </button>
          <button
            onClick={handleRecognize}
            disabled={isProcessing || strokes.length === 0}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessing ? 'Processing...' : 'Recognize & Apply'}
          </button>
        </div>

        {/* Instructions */}
        <div className="mt-4 text-xs text-gray-500">
          <p><strong>Supported formats:</strong></p>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>Feet: 10', 10ft, 10 feet</li>
            <li>Meters: 3m, 3.5m, 3 meters</li>
            <li>Millimeters: 3000mm, 3000</li>
            <li>Centimeters: 300cm</li>
          </ul>
        </div>
      </div>
    </div>
  );
}