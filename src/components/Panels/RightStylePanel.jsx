import React from 'react';
import { DARK_COLORS, LIGHT_COLORS, ESSENTIAL_FONTS } from '../../constants/themeConstants';

export const RightStylePanel = ({ onColorSelect, onFontSelect, selectedFont = 'Gidugu' }) => {
  const darkList = Array.isArray(DARK_COLORS) && DARK_COLORS.length > 0
    ? (DARK_COLORS.includes('#000000') ? DARK_COLORS : ['#000000', ...DARK_COLORS])
    : ['#000000', '#CC0000', '#0044AA', '#006622', '#880088'];

  const lightList = Array.isArray(LIGHT_COLORS) && LIGHT_COLORS.length > 0
    ? (LIGHT_COLORS.includes('#ffffff') ? LIGHT_COLORS : ['#ffffff', ...LIGHT_COLORS])
    : ['#ffffff', '#FFE6E6', '#E6F0FF', '#E6FFE6', '#FFF0E6'];

  const fontList = Array.isArray(ESSENTIAL_FONTS) && ESSENTIAL_FONTS.length > 0
    ? ESSENTIAL_FONTS
    : ['Gidugu', 'Gurajada', 'Peddana', 'Ramabhadra'];

  return (
    <div
      style={{
        width: '250px',
        background: '#f4f4f4',
        borderLeft: '1px solid #ddd',
        padding: '15px',
        paddingBottom: '120px',
        height: '100%',
        boxSizing: 'border-box',
        overflowY: 'auto',
        flexShrink: 0
      }}
    >
      <h4 style={{ margin: '0 0 10px 0', borderBottom: '1px solid #ccc', paddingBottom: '5px', color: '#222' }}>
        స్టైల్ & కలర్ ప్యానెల్
      </h4>

      <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px', color: '#222' }}>
        తెలుగు ఫాంట్ స్టైల్:
      </label>
      <select
        value={selectedFont}
        onMouseDown={(e) => e.stopPropagation()}
        onChange={(e) => {
          const chosenFont = e.target.value;
          if (onFontSelect) onFontSelect(chosenFont);
        }}
        style={{ width: '100%', marginBottom: '15px', padding: '6px', background: '#fff', color: '#000', border: '1px solid #aaa', borderRadius: '4px' }}
      >
        {fontList.map((font, idx) => (
          <option key={idx} value={font}>{font}</option>
        ))}
      </select>

      <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', color: '#222' }}>
        ముదురు రంగులు (అక్షరాలు/హెడ్‌లైన్స్):
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', marginBottom: '16px' }}>
        {darkList.map((color, idx) => (
          <div
            key={idx}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onColorSelect && onColorSelect('DARK', color)}
            title={color === '#000000' ? 'బ్లాక్ కలర్' : color}
            style={{
              width: '100%',
              height: '28px',
              background: color,
              cursor: 'pointer',
              border: '1px solid #333',
              borderRadius: '3px',
              boxSizing: 'border-box'
            }}
          />
        ))}
      </div>

      <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', color: '#222' }}>
        లేత రంగులు (గ్రిడ్ బ్యాక్‌గ్రౌండ్):
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
        {lightList.map((color, idx) => (
          <div
            key={idx}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onColorSelect && onColorSelect('LIGHT', color)}
            title={color === '#ffffff' ? 'వైట్ కలర్' : 'సెలెక్ట్ చేసిన గ్రిడ్ బాక్స్‌కి బ్యాక్‌గ్రౌండ్ మారుతుంది'}
            style={{
              width: '100%',
              height: '28px',
              background: color,
              cursor: 'pointer',
              border: '1px solid #333',
              borderRadius: '3px',
              boxSizing: 'border-box'
            }}
          />
        ))}
      </div>
    </div>
  );
};
