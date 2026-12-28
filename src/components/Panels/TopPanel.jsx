import React, { useState, useEffect } from "react";

export default function TopPanel({
  activeMode = "new-master",
  onSelectMode = () => {},
  savedLayoutsCount = 0,
  isMobileView = false,
  activeMobileSection = "tools-grids",
  onSelectMobileSection = () => {},
  renderMobileRightPanelContent = null,
  onExportJSON = null,
  onImportJSON = null,
}) {
  const [detectedMobile, setDetectedMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  const [showMobileRightDrawer, setShowMobileRightDrawer] = useState(false);

  useEffect(() => {
    const handleResize = () => setDetectedMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const mobile = isMobileView || detectedMobile;

  const handleMobileSectionClick = (section) => {
    onSelectMobileSection(section);
    setShowMobileRightDrawer(false);
  };

  return (
    <header
      className="satvika-top-panel"
      style={{
        width: "100%",
        backgroundColor: "#141414",
        color: "#ffffff",
        boxSizing: "border-box",
        borderBottom: mobile ? "3px solid #e11d48" : "1px solid #2e2e2e",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: mobile ? "1fr 1fr" : "repeat(3, minmax(0, 1fr))",
          gap: "8px",
          padding: "8px 10px",
        }}
      >
        <button
          type="button"
          onClick={() => onSelectMode("new-master")}
          aria-pressed={activeMode === "new-master"}
          style={{
            padding: "10px 12px", borderRadius: "6px", fontWeight: 700,
            fontSize: mobile ? "13px" : "14px", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            border: activeMode === "new-master" ? "2px solid #4ade80" : "1px solid #374151",
            backgroundColor: activeMode === "new-master" ? "#15803d" : "#1f2937",
            color: "#ffffff",
          }}
        >
          <span>✚</span><span>న్యూస్ మాస్టర్ డిజైన్</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode("saved-layouts")}
          aria-pressed={activeMode === "saved-layouts"}
          style={{
            padding: "10px 12px", borderRadius: "6px", fontWeight: 700,
            fontSize: mobile ? "13px" : "14px", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            border: activeMode === "saved-layouts" ? "2px solid #fbbf24" : "1px solid #374151",
            backgroundColor: activeMode === "saved-layouts" ? "#92400e" : "#1f2937",
            color: "#ffffff",
          }}
        >
          <span>📂</span><span>సేవ్డ్ మాస్టర్ లే అవుట్స్ ({savedLayoutsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode("mobile-upload")}
          aria-pressed={activeMode === "mobile-upload"}
          style={{
            gridColumn: mobile ? "1 / -1" : "auto",
            padding: "10px 12px", borderRadius: "6px", fontWeight: 700,
            fontSize: mobile ? "13px" : "14px", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            border: activeMode === "mobile-upload" ? "2px solid #f87171" : "1px solid #374151",
            backgroundColor: activeMode === "mobile-upload" ? "#b91c1c" : "#1f2937",
            color: "#ffffff",
          }}
        >
          <span>📱</span><span>మొబైల్ అప్లోడ్</span>
        </button>
      </div>

      {mobile && (
        <div style={{ padding: "0 10px 10px 10px", borderTop: "1px solid #27272a" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", marginTop: "8px" }}>
            <button
              type="button"
              onClick={() => handleMobileSectionClick("white-paper")}
              aria-pressed={activeMobileSection === "white-paper"}
              style={{
                padding: "8px 6px", borderRadius: "6px", fontWeight: 700, fontSize: "12px", cursor: "pointer",
                border: activeMobileSection === "white-paper" ? "2px solid #86efac" : "1px solid #3f3f46",
                backgroundColor: activeMobileSection === "white-paper" ? "#166534" : "#27272a", color: "#ffffff",
              }}
            >
              📄 వైట్ పేపర్ వ్యూ
            </button>

            <button
              type="button"
              onClick={() => handleMobileSectionClick("tools-grids")}
              aria-pressed={activeMobileSection === "tools-grids"}
              style={{
                padding: "8px 6px", borderRadius: "6px", fontWeight: 700, fontSize: "12px", cursor: "pointer",
                border: activeMobileSection === "tools-grids" ? "2px solid #93c5fd" : "1px solid #3f3f46",
                backgroundColor: activeMobileSection === "tools-grids" ? "#2563eb" : "#27272a", color: "#ffffff",
              }}
            >
              🛠 టూల్ & గ్రిడ్స్
            </button>

            <button
              type="button"
              onClick={() => handleMobileSectionClick("right-panel")}
              aria-pressed={activeMobileSection === "right-panel"}
              style={{
                padding: "8px 6px", borderRadius: "6px", fontWeight: 700, fontSize: "12px", cursor: "pointer",
                border: activeMobileSection === "right-panel" ? "2px solid #e9d5ff" : "1px solid #3f3f46",
                backgroundColor: activeMobileSection === "right-panel" ? "#7e22ce" : "#27272a", color: "#ffffff",
              }}
            >
              🎨 రైట్ ప్యానెల్
            </button>
          </div>

          {!mobile && showMobileRightDrawer && renderMobileRightPanelContent && (
            <div style={{ marginTop: "8px", padding: "10px", borderRadius: "6px", backgroundColor: "#1c1c1f", border: "1px solid #3f3f46" }}>
              {renderMobileRightPanelContent()}
            </div>
          )}

          {(onExportJSON || onImportJSON) && (
            <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
              {onExportJSON && (
                <button type="button" onClick={onExportJSON} style={{ flex: 1, padding: "6px 8px", borderRadius: "5px", fontSize: "11px", fontWeight: 600, backgroundColor: "#27272a", color: "#e4e4e7", border: "1px solid #3f3f46", cursor: "pointer" }}>
                  ⬇ Export JSON
                </button>
              )}
              {onImportJSON && (
                <button type="button" onClick={onImportJSON} style={{ flex: 1, padding: "6px 8px", borderRadius: "5px", fontSize: "11px", fontWeight: 600, backgroundColor: "#27272a", color: "#e4e4e7", border: "1px solid #3f3f46", cursor: "pointer" }}>
                  ⬆ Import JSON
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
