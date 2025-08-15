"use client";

import React, { useState, useRef, useCallback } from "react";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import Head from "next/head";
import { Rnd } from "react-rnd";
import Image from "next/image";

interface TextElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  color: string;
  pageNumber: number;
}

interface ImageElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  src: string;
  file: File;
  pageNumber: number;
}

interface SignatureElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
  pageNumber: number;
}


export default function PDFEditor() {
  const [originalPdfBytes, setOriginalPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfDocument, setPdfDocument] = useState<PDFDocument | null>(null);
  const [pdfDataUris, setPdfDataUris] = useState<string[]>([]);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [pageWidth, setPageWidth] = useState<number>(595); // A4 default
  const [pageHeight, setPageHeight] = useState<number>(842); // A4 default
  
  const [textElements, setTextElements] = useState<TextElement[]>([]);
  const [imageElements, setImageElements] = useState<ImageElement[]>([]);
  const [signatureElements, setSignatureElements] = useState<SignatureElement[]>([]);
  
  const [isDrawingSignature, setIsDrawingSignature] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Convert PDF pages to images for display
  const renderPdfPages = async (pdfDoc: PDFDocument) => {
    const pages = pdfDoc.getPages();
    const dataUris: string[] = [];
    
    for (let i = 0; i < pages.length; i++) {
      const singlePagePdf = await PDFDocument.create();
      const [copiedPage] = await singlePagePdf.copyPages(pdfDoc, [i]);
      singlePagePdf.addPage(copiedPage);
      
      const pdfBytes: any = await singlePagePdf.save();
      console.log("pdfTypes: ",pdfBytes);
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const dataUri = URL.createObjectURL(blob);
      dataUris.push(dataUri);
    }
    
    return dataUris;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      alert("Please select a valid PDF file.");
      return;
    }

    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
      alert("File is too large. Please select a PDF smaller than 50MB.");
      return;
    }

    setIsLoading(true);
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfBytes = new Uint8Array(arrayBuffer);
      
      // Load PDF with pdf-lib
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pages = pdfDoc.getPages();
      
      console.log(`PDF loaded with ${pages.length} pages`);
      
      // Get first page dimensions
      const firstPage = pages[0];
      const { width, height } = firstPage.getSize();
      
      setPageWidth(width);
      setPageHeight(height);
      setOriginalPdfBytes(pdfBytes);
      setPdfDocument(pdfDoc);
      setNumPages(pages.length);
      setCurrentPage(1);
      
      // Render pages as data URIs for display
      const dataUris = await renderPdfPages(pdfDoc);
      setPdfDataUris(dataUris);
      
      // Clear existing elements
      setTextElements([]);
      setImageElements([]);
      setSignatureElements([]);
      
      setIsLoading(false);
      console.log("PDF loaded successfully");
      
    } catch (err) {
      console.error("Error loading PDF:", err);
      setIsLoading(false);
      alert("Failed to load PDF. Please check if the file is valid.");
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      alert("Image file is too large. Please select an image smaller than 10MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const newImage: ImageElement = {
        id: Date.now().toString(),
        x: 50,
        y: 50,
        width: 150,
        height: 100,
        src: e.target?.result as string,
        file: file,
        pageNumber: currentPage,
      };
      setImageElements((prev) => [...prev, newImage]);
      console.log("Image added to page", currentPage);
    };

    reader.onerror = () => {
      alert("Failed to read image file. Please try again.");
    };

    reader.readAsDataURL(file);
  };

  const addTextElement = () => {
    const newText: TextElement = {
      id: Date.now().toString(),
      x: 50,
      y: 50,
      width: 200,
      height: 50,
      text: "Click to edit this text",
      fontSize: 16,
      color: "#000000",
      pageNumber: currentPage,
    };
    setTextElements((prev) => [...prev, newText]);
  };

  const updateTextElement = (id: string, updates: Partial<TextElement>) => {
    setTextElements((prev) =>
      prev.map((el) => (el.id === id ? { ...el, ...updates } : el))
    );
  };

  const updateImageElement = (id: string, updates: Partial<ImageElement>) => {
    setImageElements((prev) =>
      prev.map((el) => (el.id === id ? { ...el, ...updates } : el))
    );
  };

  const updateSignatureElement = (id: string, updates: Partial<SignatureElement>) => {
    setSignatureElements((prev) =>
      prev.map((el) => (el.id === id ? { ...el, ...updates } : el))
    );
  };

  const removeElement = (id: string, type: "text" | "image" | "signature") => {
    switch (type) {
      case "text":
        setTextElements((prev) => prev.filter((el) => el.id !== id));
        break;
      case "image":
        setImageElements((prev) => prev.filter((el) => el.id !== id));
        break;
      case "signature":
        setSignatureElements((prev) => prev.filter((el) => el.id !== id));
        break;
    }
  };

  // Signature drawing functions
  const startDrawingSignature = () => {
    setIsDrawingSignature(true);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
      }
    }
  };

  const handleMouseDown = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingSignature) return;
    setIsDrawing(true);
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    ctx.beginPath();
    ctx.moveTo(x, y);
  }, [isDrawingSignature]);

  const handleMouseMove = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingSignature || !isDrawing) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    ctx.lineTo(x, y);
    ctx.stroke();
  }, [isDrawingSignature, isDrawing]);

  const handleMouseUp = useCallback(() => {
    setIsDrawing(false);
  }, []);

  const saveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Check if canvas has content
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const isEmpty = !imageData.data.some((channel) => channel !== 0);

    if (isEmpty) {
      alert("Please draw a signature before saving.");
      return;
    }

    const dataUrl = canvas.toDataURL("image/png");
    const newSignature: SignatureElement = {
      id: Date.now().toString(),
      x: 50,
      y: 50,
      width: 200,
      height: 100,
      dataUrl: dataUrl,
      pageNumber: currentPage,
    };
    
    setSignatureElements((prev) => [...prev, newSignature]);
    setIsDrawingSignature(false);
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    console.log("Signature saved to page", currentPage);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (ctx && canvas) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const savePDF = async () => {
    if (!originalPdfBytes) {
      alert("No PDF loaded");
      return;
    }

    try {
      console.log("Starting PDF save process...");
      
      // Create a new PDF document from original bytes
      const pdfDoc = await PDFDocument.load(originalPdfBytes);
      const pages = pdfDoc.getPages();
      
      // Embed font for text elements
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      // Process each page
      for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
        const pageNumber = pageIndex + 1;
        const page = pages[pageIndex];
        const { height: pdfPageHeight } = page.getSize();

        // Add text elements for this page
        const pageTexts = textElements.filter(el => el.pageNumber === pageNumber);
        for (const textEl of pageTexts) {
          const lines = textEl.text.split("\n");
          const lineHeight = textEl.fontSize * 1.2;
          let currentY = pdfPageHeight - textEl.y - textEl.fontSize; // Baseline for first line

          for (const line of lines) {
            page.drawText(line, {
              x: textEl.x,
              y: currentY,
              size: textEl.fontSize,
              font: font,
              color: rgb(0, 0, 0),
            });
            currentY -= lineHeight;
          }
        }

        // Add image elements for this page
        const pageImages = imageElements.filter(el => el.pageNumber === pageNumber);
        for (const imageEl of pageImages) {
          try {
            const imageBytes = await imageEl.file.arrayBuffer();
            let embeddedImage;

            if (imageEl.file.type === "image/jpeg" || imageEl.file.type === "image/jpg") {
              embeddedImage = await pdfDoc.embedJpg(imageBytes);
            } else if (imageEl.file.type === "image/png") {
              embeddedImage = await pdfDoc.embedPng(imageBytes);
            } else {
              console.warn("Unsupported image type:", imageEl.file.type);
              continue;
            }

            // Use unscaled coordinates for PDF rendering
            const x = imageEl.x;
            const y = pdfPageHeight - imageEl.y - imageEl.height;
            const width = imageEl.width;
            const height = imageEl.height;

            page.drawImage(embeddedImage, { x, y, width, height });
          } catch (e) {
            console.error("Failed to embed image:", e);
          }
        }

        // Add signature elements for this page
        const pageSignatures = signatureElements.filter(el => el.pageNumber === pageNumber);
        for (const sigEl of pageSignatures) {
          try {
            const response = await fetch(sigEl.dataUrl);
            const signatureBytes = await response.arrayBuffer();
            const embeddedSignature = await pdfDoc.embedPng(signatureBytes);

            // Use unscaled coordinates for PDF rendering
            const x = sigEl.x;
            const y = pdfPageHeight - sigEl.y - sigEl.height;
            const width = sigEl.width;
            const height = sigEl.height;

            page.drawImage(embeddedSignature, { x, y, width, height });
          } catch (e) {
            console.error("Failed to embed signature:", e);
          }
        }
      }

      // Save the modified PDF
      const pdfBytes: any = await pdfDoc.save();
      
      // Download the PDF
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "edited-document.pdf";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      alert("PDF saved successfully!");
      console.log("PDF save completed");
      
    } catch (error) {
      console.error("Error saving PDF:", error);
      alert("Failed to save PDF. Please try again.");
    }
  };

  // Get elements for current page
  const currentPageTexts = textElements.filter(el => el.pageNumber === currentPage);
  const currentPageImages = imageElements.filter(el => el.pageNumber === currentPage);
  const currentPageSignatures = signatureElements.filter(el => el.pageNumber === currentPage);

  return (
    <>
      <Head>
        <title>PDF Editor - Next.js</title>
        <meta name="description" content="Edit PDFs directly in your browser" />
      </Head>

      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">PDF Editor</h1>
                <p className="text-gray-600">Add text, images, and signatures to your PDFs</p>
              </div>
              <div className="flex space-x-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".pdf"
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-6 py-2 rounded-lg transition-colors font-medium"
                >
                  {isLoading ? "Loading..." : "📁 Upload PDF"}
                </button>
                {pdfDocument && !isLoading && (
                  <button
                    onClick={savePDF}
                    className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition-colors font-medium"
                  >
                    💾 Download PDF
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="flex h-screen">
          {/* Sidebar */}
          <div className="w-80 bg-white shadow-lg h-full overflow-y-auto">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-6">Editing Tools</h3>
              
              {/* Tools */}
              <div className="space-y-3 mb-8">
                <button
                  onClick={addTextElement}
                  disabled={!pdfDocument}
                  className="w-full text-left px-4 py-4 rounded-xl hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center border border-gray-200 hover:border-blue-300"
                >
                  <span className="text-2xl mr-4">📝</span>
                  <div>
                    <div className="font-medium">Add Text</div>
                    <div className="text-sm text-gray-500">Insert editable text</div>
                  </div>
                </button>
                
                <input
                  type="file"
                  ref={imageInputRef}
                  onChange={handleImageUpload}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  onClick={() => imageInputRef.current?.click()}
                  disabled={!pdfDocument}
                  className="w-full text-left px-4 py-4 rounded-xl hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center border border-gray-200 hover:border-blue-300"
                >
                  <span className="text-2xl mr-4">🖼️</span>
                  <div>
                    <div className="font-medium">Add Image</div>
                    <div className="text-sm text-gray-500">Upload JPG or PNG</div>
                  </div>
                </button>
                
                <button
                  onClick={startDrawingSignature}
                  disabled={!pdfDocument}
                  className="w-full text-left px-4 py-4 rounded-xl hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center border border-gray-200 hover:border-blue-300"
                >
                  <span className="text-2xl mr-4">✍️</span>
                  <div>
                    <div className="font-medium">Add Signature</div>
                    <div className="text-sm text-gray-500">Draw your signature</div>
                  </div>
                </button>
              </div>

              {/* Page Navigation */}
              {numPages > 0 && (
                <div className="mb-8">
                  <h4 className="font-semibold text-gray-900 mb-4">Page Navigation</h4>
                  <div className="flex items-center justify-center space-x-4">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage <= 1}
                      className="p-3 bg-gray-100 rounded-lg disabled:opacity-50 hover:bg-gray-200 transition-colors"
                    >
                      ← Previous
                    </button>
                    <div className="font-medium px-4 py-2 bg-blue-100 rounded-lg">
                      Page {currentPage} of {numPages}
                    </div>
                    <button
                      onClick={() => setCurrentPage(Math.min(numPages, currentPage + 1))}
                      disabled={currentPage >= numPages}
                      className="p-3 bg-gray-100 rounded-lg disabled:opacity-50 hover:bg-gray-200 transition-colors"
                    >
                      Next →
                    </button>
                  </div>
                </div>
              )}

              {/* Zoom Control */}
              {pdfDocument && (
                <div className="mb-8">
                  <h4 className="font-semibold text-gray-900 mb-4">Zoom</h4>
                  <div className="flex items-center space-x-4">
                    <span className="text-sm font-medium text-gray-700">50%</span>
                    <input
                      type="range"
                      min="0.5"
                      max="2.0"
                      step="0.1"
                      value={scale}
                      onChange={(e) => setScale(Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm font-medium text-gray-700">200%</span>
                  </div>
                  <div className="text-center mt-2 text-sm text-gray-600">
                    Current: {Math.round(scale * 100)}%
                  </div>
                </div>
              )}

              {/* Signature Drawing Panel */}
              {isDrawingSignature && (
                <div className="border-2 border-blue-200 rounded-xl p-4 bg-blue-50">
                  <h4 className="font-semibold text-gray-900 mb-3">Draw Your Signature</h4>
                  <div className="bg-white rounded-lg p-2">
                    <canvas
                      ref={canvasRef}
                      width={280}
                      height={140}
                      className="border-2 border-dashed border-gray-300 rounded-lg cursor-crosshair w-full"
                      onMouseDown={handleMouseDown}
                      onMouseMove={handleMouseMove}
                      onMouseUp={handleMouseUp}
                      onMouseLeave={handleMouseUp}
                    />
                  </div>
                  <div className="mt-4 flex space-x-2">
                    <button
                      onClick={saveSignature}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                    >
                      ✓ Save Signature
                    </button>
                    <button
                      onClick={clearSignature}
                      className="flex-1 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors font-medium"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Page Elements Info */}
              {(currentPageTexts.length > 0 || currentPageImages.length > 0 || currentPageSignatures.length > 0) && (
                <div className="mt-8 p-4 bg-green-50 rounded-xl border border-green-200">
                  <h4 className="font-semibold text-gray-900 mb-3">Current Page Elements</h4>
                  <div className="space-y-2 text-sm">
                    {currentPageTexts.length > 0 && (
                      <div className="flex items-center">
                        <span className="w-6">📝</span>
                        <span>{currentPageTexts.length} text element{currentPageTexts.length > 1 ? 's' : ''}</span>
                      </div>
                    )}
                    {currentPageImages.length > 0 && (
                      <div className="flex items-center">
                        <span className="w-6">🖼️</span>
                        <span>{currentPageImages.length} image{currentPageImages.length > 1 ? 's' : ''}</span>
                      </div>
                    )}
                    {currentPageSignatures.length > 0 && (
                      <div className="flex items-center">
                        <span className="w-6">✍️</span>
                        <span>{currentPageSignatures.length} signature{currentPageSignatures.length > 1 ? 's' : ''}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 p-8 overflow-auto">
            {!pdfDocument ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center max-w-md">
                  <div className="w-32 h-32 mx-auto mb-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-6xl">📄</span>
                  </div>
                  <h2 className="text-3xl font-bold text-gray-900 mb-4">
                    Welcome to PDF Editor
                  </h2>
                  <p className="text-lg text-gray-600 mb-8">
                    Upload a PDF file to start adding text, images, and signatures directly in your browser.
                  </p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-8 py-4 rounded-xl transition-colors font-semibold text-lg"
                  >
                    {isLoading ? "Loading..." : "📁 Choose PDF File"}
                  </button>
                  {isLoading && (
                    <div className="mt-6">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                      <p className="mt-2 text-gray-600">Processing your PDF...</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto">
                {/* PDF Display Area */}
                <div className="bg-white rounded-lg shadow-lg p-8">
                  <div className="relative inline-block" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                    {/* PDF Page Background */}
                    <div 
                      className="relative bg-white shadow-lg"
                      style={{ 
                        width: `${pageWidth}px`, 
                        height: `${pageHeight}px`,
                        border: '1px solid #e5e7eb'
                      }}
                    >
                      {/* Display the PDF page using object tag */}
                      {pdfDataUris[currentPage - 1] && (
                        <object
                          data={pdfDataUris[currentPage - 1]}
                          type="application/pdf"
                          width="100%"
                          height="100%"
                          className="absolute inset-0"
                        >
                          <p>Your browser doesnt support PDFs. <a href={pdfDataUris[currentPage - 1]}>Download the PDF</a></p>
                        </object>
                      )}

                      {/* Overlay Elements */}
                      {/* Text Elements */}
                      {currentPageTexts.map((textEl) => (
                        <Rnd
                          key={textEl.id}
                          size={{ width: textEl.width, height: textEl.height }}
                          position={{ x: textEl.x, y: textEl.y }}
                          onDragStop={(_e, d) => {
                            updateTextElement(textEl.id, { x: d.x, y: d.y });
                          }}
                          onResizeStop={(_e, _direction, ref, _delta, position) => {
                            updateTextElement(textEl.id, {
                              width: parseFloat(ref.style.width),
                              height: parseFloat(ref.style.height),
                              x: position.x,
                              y: position.y,
                            });
                          }}
                          dragHandleClassName="drag-handle"
                          scale={scale}
                          bounds="parent"
                        >
                          <div className="w-full h-full group relative overflow-hidden">
                            <div className="drag-handle absolute top-0 left-0 right-0 h-4 bg-gray-200 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-move text-gray-600 text-xs">
                              ☰
                            </div>
                            <textarea
                              value={textEl.text}
                              onChange={(e) => updateTextElement(textEl.id, { text: e.target.value })}
                              className="w-full h-full p-2 border-2 border-dashed border-blue-400 bg-white rounded shadow-sm resize-none"
                              style={{
                                fontSize: `${textEl.fontSize}px`,
                                color: textEl.color,
                              }}
                            />
                            <button
                              onClick={() => removeElement(textEl.id, "text")}
                              className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full w-6 h-6 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow-lg"
                            >
                              ×
                            </button>
                          </div>
                        </Rnd>
                      ))}

                      {/* Image Elements */}
                      {currentPageImages.map((imageEl) => (
                        <Rnd
                          key={imageEl.id}
                          size={{ width: imageEl.width, height: imageEl.height }}
                          position={{ x: imageEl.x, y: imageEl.y }}
                          onDragStop={(_e, d) => {
                            updateImageElement(imageEl.id, { x: d.x, y: d.y });
                          }}
                          onResizeStop={(_e, _direction, ref, _delta, position) => {
                            updateImageElement(imageEl.id, {
                              width: parseFloat(ref.style.width),
                              height: parseFloat(ref.style.height),
                              x: position.x,
                              y: position.y,
                            });
                          }}
                          dragHandleClassName="drag-handle"
                          scale={scale}
                          lockAspectRatio={true}
                          bounds="parent"
                        >
                          <div className="w-full h-full group relative">
                            <div className="drag-handle absolute top-0 left-0 right-0 h-4 bg-gray-200 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-move text-gray-600 text-xs">
                              ☰
                            </div>
                            <Image
                              height={400}
                              width={250}
                              src={imageEl.src}
                              alt="Uploaded content"
                              className="w-full h-full border-2 border-dashed border-blue-400 rounded shadow-lg object-contain"
                            />
                            <button
                              onClick={() => removeElement(imageEl.id, "image")}
                              className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full w-6 h-6 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow-lg"
                            >
                              ×
                            </button>
                          </div>
                        </Rnd>
                      ))}

                      {/* Signature Elements */}
                      {currentPageSignatures.map((sigEl) => (
                        <Rnd
                          key={sigEl.id}
                          size={{ width: sigEl.width, height: sigEl.height }}
                          position={{ x: sigEl.x, y: sigEl.y }}
                          onDragStop={(_e, d) => {
                            updateSignatureElement(sigEl.id, { x: d.x, y: d.y });
                          }}
                          onResizeStop={(_e, _direction, ref, _delta, position) => {
                            updateSignatureElement(sigEl.id, {
                              width: parseFloat(ref.style.width),
                              height: parseFloat(ref.style.height),
                              x: position.x,
                              y: position.y,
                            });
                          }}
                          dragHandleClassName="drag-handle"
                          scale={scale}
                          lockAspectRatio={true}
                          bounds="parent"
                        >
                          <div className="w-full h-full group relative">
                            <div className="drag-handle absolute top-0 left-0 right-0 h-4 bg-gray-200 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-move text-gray-600 text-xs">
                              ☰
                            </div>
                            <Image
                              height={400}
                              width={250}
                              src={sigEl.dataUrl}
                              alt="Signature"
                              className="w-full h-full border-2 border-dashed border-blue-400 rounded shadow-lg object-contain"
                            />
                            <button
                              onClick={() => removeElement(sigEl.id, "signature")}
                              className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full w-6 h-6 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow-lg"
                            >
                              ×
                            </button>
                          </div>
                        </Rnd>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Instructions */}
                <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-blue-900 mb-3">How to Use</h3>
                  <div className="grid md:grid-cols-3 gap-4 text-sm text-blue-800">
                    <div className="flex items-start space-x-2">
                      <div>
                        <div className="font-medium">Add Text</div>
                        <div>Click Add Text then drag and edit the text box</div>
                      </div>
                    </div>
                    <div className="flex items-start space-x-2">
                   
                      <div>
                        <div className="font-medium">Add Images</div>
                        <div>Upload JPG or PNG files and position them</div>
                      </div>
                    </div>
                    <div className="flex items-start space-x-2">
                      <span className="text-xl">✍️</span>
                      <div>
                        <div className="font-medium">Add Signatures</div>
                        <div>Draw your signature and place it anywhere</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}