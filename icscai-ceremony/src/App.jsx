
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";

import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import CurtainScene from "./components/CurtainScene";

// PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export default function App() {
  const [opening, setOpening] = useState(false);
  const [opened, setOpened] = useState(false);
  const [showPDF, setShowPDF] = useState(false);

  const [numPages, setNumPages] = useState(null);
  const [pdfError, setPdfError] = useState("");

  // PDF zoom
  const [zoom, setZoom] = useState(0.6);

  // PDF responsive width
  const [pageWidth, setPageWidth] = useState(800);

  const contentRef = useRef(null);
  const headingRef = useRef(null);
  const buttonRef = useRef(null);
  const pdfSectionRef = useRef(null);
  const stageRef = useRef(null);
  const pdfContainerRef = useRef(null);

  // Local PDF asset
  const PDF_URL = "/icscai-2026.pdf";

  // Open curtains
  const handleOpenCurtains = useCallback(() => {
    if (opening || opened) return;
    setOpening(true);
  }, [opening, opened]);

  const handleCurtainsOpened = useCallback(() => {
    setOpened(true);
  }, []);

  // Ceremony entrance animation
  useEffect(() => {
    if (!opened || !contentRef.current) return;

    const ctx = gsap.context(() => {
      const timeline = gsap.timeline();

      timeline.fromTo(
        contentRef.current,
        {
          opacity: 0,
          y: 40,
          scale: 0.97,
          filter: "blur(8px)"
        },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration: 1.4,
          ease: "power3.out"
        }
      );

      timeline.fromTo(
        headingRef.current,
        { letterSpacing: "12px" },
        {
          letterSpacing: "4px",
          duration: 1.2,
          ease: "power2.out"
        },
        "-=0.8"
      );

      timeline.fromTo(
        buttonRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: "power2.out"
        },
        "-=0.5"
      );
    });

    return () => ctx.revert();
  }, [opened]);

  // PDF section animation
  useEffect(() => {
    if (!showPDF || !pdfSectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        pdfSectionRef.current,
        {
          opacity: 0,
          scale: 1.025,
          clipPath: "inset(0 100% 0 0)",
          filter: "blur(10px)"
        },
        {
          opacity: 1,
          scale: 1,
          clipPath: "inset(0 0% 0 0)",
          filter: "blur(0px)",
          duration: 1.05,
          ease: "power3.inOut"
        }
      );

      gsap.to(stageRef.current, {
        opacity: 0,
        scale: 0.98,
        filter: "blur(12px)",
        duration: 0.85,
        delay: 0.12,
        ease: "power2.inOut"
      });
    });

    return () => ctx.revert();
  }, [showPDF]);

  // Reveal PDF
  const handleRevealPDF = () => {
    if (showPDF) return;

    setPdfError("");
    setNumPages(null);
    setZoom(0.6);
    setShowPDF(true);
  };

  // PDF loading success
  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    setPdfError("");
  };

  // PDF loading error
  const onDocumentLoadError = (error) => {
    console.error("PDF loading error:", error);

    setPdfError(
      "Unable to load the PDF. Please verify that public/icscai-2026.pdf exists and is a valid PDF file."
    );
  };

  // Zoom in
  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.1, 2.5));
  };

  // Zoom out
  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.1, 0.5));
  };

  // Reset zoom
  const handleZoomReset = () => {
    setZoom(1);
  };

  // Responsive PDF width
  useEffect(() => {
    const container = pdfContainerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setPageWidth(Math.max(280, entry.contentRect.width - 32));
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, [showPDF]);

  // Back to ceremony
  const handleBack = () => {
    if (!pdfSectionRef.current) return;

    const timeline = gsap.timeline({
      onComplete: () => {
        setShowPDF(false);

        gsap.set(stageRef.current, {
          opacity: 1,
          scale: 1,
          filter: "blur(0px)"
        });
      }
    });

    timeline
      .to(pdfSectionRef.current, {
        opacity: 0,
        scale: 1.02,
        clipPath: "inset(0 0 0 100%)",
        filter: "blur(8px)",
        duration: 0.65,
        ease: "power2.in"
      })
      .to(
        stageRef.current,
        {
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
          duration: 0.75,
          ease: "power3.out"
        },
        0.2
      );
  };

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        !opening &&
        !opened &&
        (event.key === "Enter" || event.key === " ")
      ) {
        event.preventDefault();
        handleOpenCurtains();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [opening, opened, handleOpenCurtains]);

  return (
    <main className="relative h-screen w-full overflow-hidden bg-[#260303] text-white">

      {/* Ceremony background */}
      <section
        ref={stageRef}
        className="stage absolute inset-0 z-0 flex items-center justify-center
        bg-[radial-gradient(ellipse_at_center,#6b1111_0%,#380404_65%,#170202_100%)]"
      >

        <div
          className="absolute inset-0 pointer-events-none
          bg-[radial-gradient(ellipse_at_50%_20%,rgba(225,181,100,0.15),transparent_60%)]"
        />

        {/* Ceremony content */}
        <div
          ref={contentRef}
          className={`relative z-10 w-full max-w-5xl px-6 text-center
          ${opened ? "pointer-events-auto" : "pointer-events-none"}`}
          style={{ opacity: 0 }}
        >

          <p className="mb-8 text-[10px] md:text-xs tracking-[4px]
            text-[#d8b46a] uppercase font-sans">
            RIT Roorkee in collaboration with AIT Thailand
          </p>

          <div className="mx-auto mb-8 h-px w-28
            bg-gradient-to-r from-transparent via-[#e1bd76] to-transparent"
          />

          <h1
            ref={headingRef}
            className="text-6xl md:text-8xl lg:text-9xl
            font-medium text-[#f1d79f] leading-tight
            drop-shadow-[0_5px_25px_rgba(0,0,0,0.4)]"
          >
            ICSCAI <span className="text-white">2026</span>
          </h1>

          <p className="mt-6 text-xl md:text-3xl tracking-[2px]
            text-[#e5c47f]">
            Conference Souvenir & Book of Abstracts Revealing Ceremony
          </p>

          <div className="mx-auto my-8 h-px w-28
            bg-gradient-to-r from-transparent via-[#e1bd76] to-transparent"
          />

          <p className="mx-auto max-w-xl text-sm md:text-base
            leading-8 text-white/75 font-sans">
            A glimpse into the future of intelligent systems,
            computing and artificial intelligence.
          </p>

          <button
            ref={buttonRef}
            onClick={handleRevealPDF}
            className="mt-12 border border-[#d8b46a]
            px-10 py-4 text-sm font-semibold tracking-[3px]
            text-[#f3dfaa] transition-all duration-300
            hover:bg-[#d8b46a] hover:text-[#350303]
            hover:shadow-[0_0_30px_rgba(216,180,106,0.25)]"
            style={{ opacity: 0 }}
          >
            REVEAL NOW <span className="ml-3">→</span>
          </button>

        </div>
      </section>

      {/* 3D Curtains */}
      {!opened && (
        <>
          <div className="absolute inset-0 z-20" aria-hidden="true">
            <CurtainScene
              opening={opening}
              onOpened={handleCurtainsOpened}
            />
          </div>

          {!opening && (
            <button
              onClick={handleOpenCurtains}
              aria-label="Open curtains"
              className="absolute inset-0 z-30 h-full w-full
              cursor-pointer bg-transparent"
            />
          )}
        </>
      )}

      {/* React PDF Viewer */}
      {showPDF && (
        <section
          ref={pdfSectionRef}
          className="absolute inset-0 z-50 flex flex-col bg-[#171717]"
          style={{ opacity: 0 }}
        >

          {/* Header */}
          <header className="flex min-h-16 items-center justify-between
            gap-3 border-b border-[#d8b46a]/30 bg-[#350505]
            px-4 md:px-8 py-3">

            <h2 className="text-sm md:text-lg tracking-[2px] text-[#f3dfaa]">
              ICSCAI 2026
            </h2>

            <button
              onClick={handleBack}
              className="border border-[#d8b46a] px-4 py-2
              text-xs text-[#f3dfaa] transition
              hover:bg-[#d8b46a] hover:text-[#350303]"
            >
              ← Back to Ceremony
            </button>

          </header>

          {/* PDF Toolbar */}
          <div className="flex flex-wrap items-center justify-center gap-3
            border-b border-white/10 bg-[#222] px-3 py-3">

            {/* Zoom Out */}
            <button
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              aria-label="Zoom out"
              className="h-9 w-9 border border-[#d8b46a]/50
              text-lg text-[#f3dfaa] transition
              hover:bg-[#d8b46a] hover:text-[#350303]
              disabled:opacity-30"
            >
              −
            </button>

            {/* Zoom Percentage */}
            <button
              onClick={handleZoomReset}
              title="Reset zoom"
              className="min-w-16 px-2 py-1 text-sm
              text-white/80 hover:text-[#f3dfaa]"
            >
              {Math.round(zoom * 100)}%
            </button>

            {/* Zoom In */}
            <button
              onClick={handleZoomIn}
              disabled={zoom >= 2.5}
              aria-label="Zoom in"
              className="h-9 w-9 border border-[#d8b46a]/50
              text-lg text-[#f3dfaa] transition
              hover:bg-[#d8b46a] hover:text-[#350303]
              disabled:opacity-30"
            >
              +
            </button>

            {/* Divider */}
            <div className="mx-2 h-6 w-px bg-white/20" />

            {/* Total Pages */}
            <span className="text-sm text-white/80">
              {numPages ? `${numPages} Pages` : "Loading..."}
            </span>

          </div>

          {/* Continuous PDF Document */}
          <div
            ref={pdfContainerRef}
            className="flex-1 min-h-0 overflow-auto p-4
            flex flex-col items-center bg-[#303030]"
          >

            {pdfError ? (
              <div className="mt-10 max-w-lg text-center text-red-300">
                {pdfError}

                <p className="mt-3 text-sm text-white/60">
                  The PDF is served locally from public/icscai-2026.pdf.
                </p>
              </div>
            ) : (
              <Document
                file={PDF_URL}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={
                  <div className="mt-10 text-[#e1bd76]">
                    Loading ICSCAI 2026 PDF...
                  </div>
                }
              >

                {/* Render every PDF page */}
                {Array.from(
                  new Array(numPages || 0),
                  (_, index) => (
                    <div
                      key={`page_${index + 1}`}
                      className="mb-6 shadow-2xl"
                    >
                      <Page
                        pageNumber={index + 1}
                        width={pageWidth * zoom}
                        renderTextLayer
                        renderAnnotationLayer
                      />
                    </div>
                  )
                )}

              </Document>
            )}

          </div>

        </section>
      )}

    </main>
  );
}
