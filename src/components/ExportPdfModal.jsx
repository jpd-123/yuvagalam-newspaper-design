import React, { useState } from 'react';

export default function ExportPdfModal({
  onClose,
  pagesElements = {},
  paperSize = 'బ్రాడ్ షీట్',
  bgColor = '#ffffff',
  selectedFont = 'Gidugu'
}) {
  const [statusMsg, setStatusMsg] = useState('');
  const pageKeys = Object.keys(pagesElements || {}).sort((a, b) => Number(a) - Number(b));

  const handlePrintExport = () => {
    setStatusMsg('ప్రింట్/PDF డైలాగ్ తెరుస్తోంది...');
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '12px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: '#263238',
          color: '#ffffff',
          border: '1px solid #90caf9',
          borderRadius: '6px',
          padding: '14px',
          boxSizing: 'border-box',
          fontFamily: selectedFont
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
          <strong style={{ fontSize: '15px', color: '#ffcc80' }}>PDF ఎగుమతి</strong>
          <button
            type="button"
            onClick={onClose}
            style={{ background: '#c62828', color: '#fff', border: 'none', borderRadius: '3px', padding: '4px 9px', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        <div style={{ fontSize: '12px', lineHeight: 1.6, background: '#1c2529', padding: '10px', borderRadius: '4px', marginBottom: '12px' }}>
          <div>పేపర్ సైజు: <strong>{paperSize}</strong></div>
          <div>సిద్ధమైన పేజీలు: <strong>{pageKeys.length || 1}</strong></div>
          <div>బ్యాక్‌గ్రౌండ్ రంగు: <span style={{ display: 'inline-block', width: '12px', height: '12px', background: bgColor, border: '1px solid #fff', verticalAlign: 'middle', marginLeft: '4px' }} /></div>
        </div>

        {statusMsg && (
          <div style={{ fontSize: '12px', color: '#a5d6a7', marginBottom: '10px' }}>
            {statusMsg}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{ background: '#455a64', color: '#fff', border: 'none', borderRadius: '4px', padding: '7px 12px', cursor: 'pointer' }}
          >
            మూసివేయి
          </button>
          <button
            type="button"
            onClick={handlePrintExport}
            style={{ background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '4px', padding: '7px 14px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            PDF గా సేవ్ / ప్రింట్
          </button>
        </div>
      </div>
    </div>
  );
}

