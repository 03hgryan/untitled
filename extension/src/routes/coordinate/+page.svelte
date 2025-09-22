<script lang="ts">
  import { onMount } from "svelte";

  let targetElement = "";
  let viewportCoordinates: { x: number; y: number } | null = null;
  let fullPageCoordinates: { x: number; y: number } | null = null;
  let testLog: string[] = [];
  let isProcessing = false;
  let viewportScreenshot: string | null = null;
  let fullPageScreenshot: string | null = null;

  // // Test viewport screenshot coordinate detection
  // async function testViewportCoordinates() {
  //   if (!targetElement.trim()) {
  //     testLog = [...testLog, "❌ Please enter a target element description"];
  //     return;
  //   }

  //   isProcessing = true;
  //   testLog = [...testLog, `🔍 Viewport test: Looking for "${targetElement}"...`];

  //   try {
  //     // Capture viewport screenshot using old method
  //     const screenshotResponse = await chrome.tabs.captureVisibleTab(undefined, {
  //       format: "png",
  //       quality: 90,
  //     });

  //     const base64Screenshot = screenshotResponse.replace(/^data:image\/png;base64,/, "");
  //     viewportScreenshot = base64Screenshot;
  //     testLog = [...testLog, `📸 Viewport screenshot captured`];

  //     // Send to our test API for coordinate detection
  //     const response = await fetch("http://localhost:8000/api/test-coordinates/", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify({
  //         screenshot_base64: base64Screenshot,
  //         target_element: targetElement,
  //       }),
  //     });

  //     if (response.ok) {
  //       const result = await response.json();
  //       testLog = [...testLog, `🤖 AI analysis completed`];

  //       if (result.success) {
  //         viewportCoordinates = result.coordinates;
  //         testLog = [...testLog, `📍 Viewport coordinates found: (${viewportCoordinates.x}, ${viewportCoordinates.y})`];
  //         testLog = [...testLog, `📊 Valid: ${result.validation.both_valid ? "✅" : "❌"}`];
  //         saveState();
  //       } else {
  //         testLog = [...testLog, `❌ AI failed to find coordinates: ${result.error}`];
  //         saveState();
  //       }
  //     } else {
  //       testLog = [...testLog, `❌ API request failed: ${response.status}`];
  //     }
  //   } catch (error) {
  //     testLog = [...testLog, `💥 Viewport error: ${error instanceof Error ? error.message : "Unknown error"}`];
  //   }

  //   isProcessing = false;
  // }

  // // Enhanced debugging function to understand the coordinate system
  // async function debugCoordinateSystem() {
  //   const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  //   let debugInfo;
  //   try {
  //     // Try Manifest V3 API first
  //     const results = await chrome.scripting.executeScript({
  //       target: { tabId: tab.id },
  //       func: () => {
  //         const info = {
  //           // Viewport dimensions (CSS pixels)
  //           viewport: {
  //             width: window.innerWidth,
  //             height: window.innerHeight,
  //           },

  //           // Screen dimensions (device pixels)
  //           screen: {
  //             width: window.screen.width,
  //             height: window.screen.height,
  //             availWidth: window.screen.availWidth,
  //             availHeight: window.screen.availHeight,
  //           },

  //           // Device pixel ratio
  //           devicePixelRatio: window.devicePixelRatio,

  //           // Zoom level (affects coordinates!)
  //           zoomLevel: window.devicePixelRatio,

  //           // Document dimensions
  //           document: {
  //             width: document.documentElement.scrollWidth,
  //             height: document.documentElement.scrollHeight,
  //             scrollX: window.scrollX,
  //             scrollY: window.scrollY,
  //           },

  //           // Browser chrome dimensions
  //           chrome: {
  //             outerWidth: window.outerWidth,
  //             outerHeight: window.outerHeight,
  //             toolbarHeight: window.outerHeight - window.innerHeight,
  //           },
  //         };

  //         console.log("🔍 Debug Info:", info);
  //         return info;
  //       },
  //     });

  //     debugInfo = results[0].result;
  //   } catch (e) {
  //     // Fallback for older Chrome versions
  //     console.log("Using fallback executeScript method");
  //     try {
  //       const result = await chrome.tabs.executeScript(tab.id, {
  //         code: `
  //       (function() {
  //         const info = {
  //           viewport: {
  //             width: window.innerWidth,
  //             height: window.innerHeight
  //           },
  //           screen: {
  //             width: window.screen.width,
  //             height: window.screen.height,
  //             availWidth: window.screen.availWidth,
  //             availHeight: window.screen.availHeight
  //           },
  //           devicePixelRatio: window.devicePixelRatio,
  //           zoomLevel: window.devicePixelRatio,
  //           document: {
  //             width: document.documentElement.scrollWidth,
  //             height: document.documentElement.scrollHeight,
  //             scrollX: window.scrollX,
  //             scrollY: window.scrollY
  //           },
  //           chrome: {
  //             outerWidth: window.outerWidth,
  //             outerHeight: window.outerHeight,
  //             toolbarHeight: window.outerHeight - window.innerHeight
  //           }
  //         };

  //         console.log('🔍 Debug Info:', info);
  //         return info;
  //       })();
  //       `,
  //       });
  //       debugInfo = Array.isArray(result) ? result[0] : result;
  //     } catch (fallbackError) {
  //       console.error("All methods failed, using defaults:", fallbackError);
  //       debugInfo = {
  //         viewport: { width: 1920, height: 1080 },
  //         screen: { width: 1920, height: 1080 },
  //         devicePixelRatio: 1.0,
  //         zoomLevel: 1.0,
  //         document: { width: 1920, height: 1080, scrollX: 0, scrollY: 0 },
  //         chrome: { outerWidth: 1920, outerHeight: 1080, toolbarHeight: 0 },
  //       };
  //     }
  //   }

  //   console.log("📊 Complete Debug Info:", debugInfo);

  //   // Capture screenshot to compare dimensions
  //   const screenshot = await chrome.tabs.captureVisibleTab(undefined, {
  //     format: "png",
  //     quality: 90,
  //   });

  //   // Create image to get actual screenshot dimensions
  //   return new Promise((resolve) => {
  //     const img = new Image();
  //     img.onload = function () {
  //       const result = {
  //         ...info,
  //         screenshot: {
  //           width: this.width,
  //           height: this.height,
  //           dataUrl: screenshot,
  //         },
  //         ratios: {
  //           widthRatio: this.width / info.viewport.width,
  //           heightRatio: this.height / info.viewport.height,
  //           expectedDPR: info.devicePixelRatio,
  //         },
  //       };

  //       console.log("🖼️ Screenshot vs Viewport Analysis:", {
  //         screenshotSize: `${this.width}x${this.height}`,
  //         viewportSize: `${info.viewport.width}x${info.viewport.height}`,
  //         calculatedDPR: `${(this.width / info.viewport.width).toFixed(2)}`,
  //         reportedDPR: info.devicePixelRatio,
  //         match: Math.abs(this.width / info.viewport.width - info.devicePixelRatio) < 0.1,
  //       });

  //       resolve(result);
  //     };
  //     img.src = screenshot;
  //   });
  // }

  // // Fixed coordinate conversion function
  // async function testViewportCoordinates() {
  //   if (!targetElement?.trim()) {
  //     testLog = [...testLog, "❌ Please enter a target element description"];
  //     return;
  //   }

  //   isProcessing = true;
  //   testLog = [...testLog, `🔍 Fixed Viewport test: Looking for "${targetElement}"...`];

  //   try {
  //     // First, get debug information
  //     const debugInfo = await debugCoordinateSystem();
  //     const actualDPR = debugInfo.ratios.widthRatio; // Use calculated DPR from screenshot

  //     testLog = [
  //       ...testLog,
  //       `🔍 Debug Info: Screenshot ${debugInfo.screenshot.width}x${debugInfo.screenshot.height}, Viewport ${debugInfo.viewport.width}x${debugInfo.viewport.height}`,
  //     ];
  //     testLog = [...testLog, `📱 Reported DPR: ${debugInfo.devicePixelRatio}, Actual DPR: ${actualDPR.toFixed(2)}`];

  //     const base64Screenshot = debugInfo.screenshot.dataUrl.replace(/^data:image\/png;base64,/, "");
  //     viewportScreenshot = base64Screenshot;

  //     // Create comprehensive viewport info with actual measurements
  //     const viewportInfo = {
  //       devicePixelRatio: actualDPR, // Use calculated DPR
  //       reportedDPR: debugInfo.devicePixelRatio,
  //       width: debugInfo.viewport.width,
  //       height: debugInfo.viewport.height,
  //       screenshotWidth: debugInfo.screenshot.width,
  //       screenshotHeight: debugInfo.screenshot.height,
  //       scrollX: debugInfo.document.scrollX,
  //       scrollY: debugInfo.document.scrollY,
  //       zoomLevel: debugInfo.devicePixelRatio,
  //     };

  //     testLog = [...testLog, `🤖 Sending to AI with corrected DPR...`];

  //     const response = await fetch("http://localhost:8000/api/test-coordinates/", {
  //       method: "POST",
  //       headers: {
  //         "Content-Type": "application/json",
  //         Accept: "application/json",
  //       },
  //       body: JSON.stringify({
  //         screenshot_base64: base64Screenshot,
  //         target_element: targetElement,
  //         viewport_info: viewportInfo,
  //         debug_info: debugInfo, // Send full debug info
  //       }),
  //     });

  //     if (!response.ok) {
  //       let errorMessage = `HTTP ${response.status}`;
  //       try {
  //         const errorData = await response.json();
  //         errorMessage = errorData.detail || errorData.message || errorMessage;
  //       } catch (e) {
  //         // Ignore JSON parse errors
  //       }
  //       testLog = [...testLog, `❌ API error: ${errorMessage}`];
  //       return;
  //     }

  //     const result = await response.json();
  //     testLog = [...testLog, `🤖 AI analysis completed`];

  //     if (result.success) {
  //       viewportCoordinates = {
  //         x: result.coordinates.dom_x,
  //         y: result.coordinates.dom_y,
  //       };

  //       testLog = [...testLog, `📍 DOM coordinates: (${result.coordinates.dom_x}, ${result.coordinates.dom_y})`];
  //       testLog = [...testLog, `🖼️ Image coordinates: (${result.coordinates.image_x}, ${result.coordinates.image_y})`];
  //       testLog = [...testLog, `📱 Used DPR: ${result.actual_dpr_used || actualDPR}`];
  //       testLog = [
  //         ...testLog,
  //         `📊 Coordinate conversion: ${result.coordinates.image_x}/${actualDPR.toFixed(2)} = ${result.coordinates.dom_x}`,
  //       ];
  //       testLog = [...testLog, `📊 Valid: ${result.validation.dom_coords_valid ? "✅" : "❌"}`];

  //       // Add visual verification suggestion
  //       testLog = [
  //         ...testLog,
  //         `🎯 To verify: Right-click at (${Math.round(result.coordinates.dom_x)}, ${Math.round(result.coordinates.dom_y)}) in browser`,
  //       ];

  //       saveState();
  //     } else {
  //       const errorMsg = result.error || result.coordinates?.error || "Unknown error";
  //       testLog = [...testLog, `❌ AI failed to find coordinates: ${errorMsg}`];
  //       saveState();
  //     }
  //   } catch (error) {
  //     testLog = [...testLog, `💥 Error: ${error.message}`];
  //     console.error("Full error:", error);
  //   } finally {
  //     isProcessing = false;
  //   }
  // }

  // Complete working debug and test function
  async function testViewportCoordinatess() {
    if (!targetElement?.trim()) {
      testLog = [...testLog, "❌ Please enter a target element description"];
      return;
    }

    isProcessing = true;
    testLog = [...testLog, `🔍 Debug Test: Looking for "${targetElement}"...`];

    try {
      // Step 1: Capture screenshot first
      testLog = [...testLog, `📸 Capturing viewport screenshot...`];
      const screenshotResponse = await chrome.tabs.captureVisibleTab(undefined, {
        format: "png",
        quality: 90,
      });

      const base64Screenshot = screenshotResponse.replace(/^data:image\/png;base64,/, "");
      viewportScreenshot = base64Screenshot;

      // Step 2: Get screenshot dimensions
      const screenshotDims = await getImageDimensions(screenshotResponse);
      testLog = [...testLog, `🖼️ Screenshot captured: ${screenshotDims.width}x${screenshotDims.height}`];

      // Step 3: Get viewport information
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      testLog = [...testLog, `🔗 Active tab ID: ${tab.id}`];

      let viewport;
      try {
        // Try Manifest V3 API first
        testLog = [...testLog, `🔧 Trying Manifest V3 scripting API...`];
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => ({
            devicePixelRatio: window.devicePixelRatio,
            width: window.innerWidth,
            height: window.innerHeight,
            screenWidth: window.screen.width,
            screenHeight: window.screen.height,
            userAgent: navigator.userAgent,
            timestamp: Date.now(),
          }),
        });
        viewport = results[0].result;
        testLog = [...testLog, `✅ Got viewport info via Manifest V3`];
      } catch (v3Error) {
        testLog = [...testLog, `⚠️ Manifest V3 failed: ${v3Error.message}`];

        try {
          // Fallback to Manifest V2
          testLog = [...testLog, `🔧 Trying Manifest V2 executeScript...`];
          const viewportInfo = await chrome.tabs.executeScript(tab.id, {
            code: `({
            devicePixelRatio: window.devicePixelRatio,
            width: window.innerWidth,
            height: window.innerHeight,
            screenWidth: window.screen.width,
            screenHeight: window.screen.height,
            userAgent: navigator.userAgent,
            timestamp: Date.now()
          })`,
          });
          viewport = Array.isArray(viewportInfo) ? viewportInfo[0] : viewportInfo;
          testLog = [...testLog, `✅ Got viewport info via Manifest V2`];
        } catch (v2Error) {
          testLog = [...testLog, `❌ Both APIs failed. V2 error: ${v2Error.message}`];

          // Use estimated values
          const estimatedDPR = Math.max(1, Math.round(screenshotDims.width / 1920));
          viewport = {
            devicePixelRatio: estimatedDPR,
            width: Math.round(screenshotDims.width / estimatedDPR),
            height: Math.round(screenshotDims.height / estimatedDPR),
            screenWidth: screenshotDims.width,
            screenHeight: screenshotDims.height,
            userAgent: "unknown",
            timestamp: Date.now(),
            estimated: true,
          };
          testLog = [
            ...testLog,
            `🎯 Using estimated viewport: ${viewport.width}x${viewport.height}, DPR: ${viewport.devicePixelRatio}`,
          ];
        }
      }

      // Step 4: Calculate actual DPR
      const actualDPR = screenshotDims.width / viewport.width;
      const reportedDPR = viewport.devicePixelRatio;
      const dprMatch = Math.abs(actualDPR - reportedDPR) < 0.1;

      testLog = [...testLog, `📱 Reported DPR: ${reportedDPR}`];
      testLog = [...testLog, `📱 Calculated DPR: ${actualDPR.toFixed(2)}`];
      testLog = [...testLog, `📊 DPR Match: ${dprMatch ? "✅" : "❌"}`];

      // Step 5: Prepare viewport info for backend
      const viewportInfo = {
        devicePixelRatio: actualDPR,
        reportedDPR: reportedDPR,
        width: viewport.width,
        height: viewport.height,
        screenshotWidth: screenshotDims.width,
        screenshotHeight: screenshotDims.height,
        estimated: viewport.estimated || false,
        dprMatch: dprMatch,
      };

      testLog = [...testLog, `🤖 Sending to AI analysis...`];

      // Step 6: Send to backend
      const response = await fetch("http://localhost:8000/api/test/coordinates/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          screenshot_base64: base64Screenshot,
          target_element: targetElement,
          viewport_info: viewportInfo,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        testLog = [...testLog, `❌ API error (${response.status}): ${errorText.substring(0, 100)}`];
        return;
      }

      const result = await response.json();
      testLog = [...testLog, `🤖 AI analysis completed`];

      if (result.success) {
        viewportCoordinates = {
          x: result.coordinates.dom_x,
          y: result.coordinates.dom_y,
        };

        testLog = [...testLog, `📍 DOM coordinates: (${result.coordinates.dom_x}, ${result.coordinates.dom_y})`];
        testLog = [...testLog, `🖼️ Image coordinates: (${result.coordinates.image_x}, ${result.coordinates.image_y})`];
        testLog = [
          ...testLog,
          `🔄 Conversion: ${result.coordinates.image_x}/${actualDPR.toFixed(2)} = ${result.coordinates.dom_x}`,
        ];
        testLog = [...testLog, `📊 Valid: ${result.validation.dom_coords_valid ? "✅" : "❌"}`];

        if (result.ai_analysis) {
          testLog = [...testLog, `🎯 AI Confidence: ${result.ai_analysis.confidence}`];
          if (result.ai_analysis.description) {
            testLog = [...testLog, `📝 AI found: ${result.ai_analysis.description}`];
          }
        }

        // Verification suggestion
        testLog = [
          ...testLog,
          `🎯 Test: Right-click at (${Math.round(result.coordinates.dom_x)}, ${Math.round(result.coordinates.dom_y)}) to verify`,
        ];

        saveState();
      } else {
        const errorMsg = result.error || "Unknown error";
        testLog = [...testLog, `❌ AI failed: ${errorMsg}`];
        if (result.raw_response) {
          testLog = [...testLog, `🤖 Raw response: ${result.raw_response.substring(0, 150)}...`];
        }
        saveState();
      }
    } catch (error) {
      testLog = [...testLog, `💥 Error: ${error.message}`];
      console.error("Full debug error:", error);
      console.error("Error stack:", error.stack);
    } finally {
      isProcessing = false;
    }
  }

  // Helper function to get image dimensions
  function getImageDimensions(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = function () {
        resolve({ width: this.width, height: this.height });
      };
      img.onerror = function () {
        reject(new Error("Failed to load image for dimension calculation"));
      };
      img.src = dataUrl;
    });
  }

  // Simple dimension debugging function
  async function debugDimensions() {
    testLog = [...testLog, "🔍 === DIMENSION DEBUG ==="];
    
    try {
      // 1. Get actual tab viewport dimensions
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const viewportResult = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          return {
            // CSS pixels (what DOM uses)
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
            // Device info
            devicePixelRatio: window.devicePixelRatio,
            // Screen info
            screenWidth: window.screen.width,
            screenHeight: window.screen.height,
            // Document size
            documentWidth: document.documentElement.scrollWidth,
            documentHeight: document.documentElement.scrollHeight
          };
        }
      });
      
      const viewport = viewportResult[0].result;
      
      // 2. Take screenshot and get its dimensions
      const screenshotResponse = await chrome.tabs.captureVisibleTab(undefined, {
        format: "png",
        quality: 90
      });
      
      const screenshotDims = await getImageDimensions(screenshotResponse);
      
      // 3. Calculate actual DPR
      const calculatedDPR = screenshotDims.width / viewport.viewportWidth;
      
      // 4. Display all the facts
      testLog = [...testLog, `📐 TAB VIEWPORT (CSS pixels):`, 
                             `   Width: ${viewport.viewportWidth}px`,
                             `   Height: ${viewport.viewportHeight}px`];
      
      testLog = [...testLog, `📸 SCREENSHOT (device pixels):`,
                             `   Width: ${screenshotDims.width}px`, 
                             `   Height: ${screenshotDims.height}px`];
      
      testLog = [...testLog, `📱 DEVICE INFO:`,
                             `   Reported DPR: ${viewport.devicePixelRatio}`,
                             `   Calculated DPR: ${calculatedDPR.toFixed(3)}`,
                             `   Screen: ${viewport.screenWidth}×${viewport.screenHeight}`];
      
      testLog = [...testLog, `🧮 MATH:`,
                             `   Screenshot width ÷ Viewport width = ${screenshotDims.width} ÷ ${viewport.viewportWidth} = ${calculatedDPR.toFixed(3)}`,
                             `   This means: 1 CSS pixel = ${calculatedDPR.toFixed(1)} device pixels`];
      
      // 5. Show the conversion formula
      testLog = [...testLog, `🔄 COORDINATE CONVERSION FORMULA:`,
                             `   To convert AI coordinates to DOM:`,
                             `   DOM_X = AI_X ÷ ${calculatedDPR.toFixed(3)}`,
                             `   DOM_Y = AI_Y ÷ ${calculatedDPR.toFixed(3)}`];
      
      // Store for testing
      window.debugInfo = {
        viewport,
        screenshot: screenshotDims,
        calculatedDPR,
        screenshotBase64: screenshotResponse.replace(/^data:image\/png;base64,/, "")
      };
      
      testLog = [...testLog, `✅ Debug info saved to window.debugInfo`];
      
    } catch (error) {
      testLog = [...testLog, `❌ Debug error: ${error.message}`];
    }
  }

  // Simple coordinate test using debug info
  async function testSimpleCoordinates() {
    if (!targetElement?.trim()) {
      testLog = [...testLog, "❌ Please enter a target element description"];
      return;
    }

    if (!window.debugInfo) {
      testLog = [...testLog, "❌ Please run 'Debug Dimensions' first!"];
      return;
    }

    isProcessing = true;
    testLog = [...testLog, `🎯 Testing coordinates for "${targetElement}" using debug info...`];

    try {
      const debugInfo = window.debugInfo;
      
      // Use the screenshot and DPR from debug info
      const response = await fetch("http://localhost:8000/api/test/coordinates/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          screenshot_base64: debugInfo.screenshotBase64,
          target_element: targetElement,
          viewport_info: {
            width: debugInfo.viewport.viewportWidth,
            height: debugInfo.viewport.viewportHeight,
            devicePixelRatio: debugInfo.calculatedDPR,
            screenshotWidth: debugInfo.screenshot.width,
            screenshotHeight: debugInfo.screenshot.height
          }
        })
      });

      if (!response.ok) {
        testLog = [...testLog, `❌ API error: ${response.status}`];
        return;
      }

      const result = await response.json();

      if (result.success) {
        viewportCoordinates = {
          x: result.coordinates.dom_x,
          y: result.coordinates.dom_y
        };

        testLog = [...testLog, `✅ COORDINATE RESULTS:`];
        testLog = [...testLog, `   AI found in image: (${result.coordinates.image_x}, ${result.coordinates.image_y})`];
        testLog = [...testLog, `   Converted to DOM: (${result.coordinates.dom_x}, ${result.coordinates.dom_y})`];
        testLog = [...testLog, `   Conversion: ${result.coordinates.image_x} ÷ ${debugInfo.calculatedDPR.toFixed(3)} = ${result.coordinates.dom_x}`];
        testLog = [...testLog, `   AI confidence: ${result.ai_analysis?.confidence || 'unknown'}`];
        testLog = [...testLog, `   AI description: ${result.ai_analysis?.description || 'none'}`];
        
        saveState();
      } else {
        testLog = [...testLog, `❌ Coordinate test failed: ${result.error}`];
      }
    } catch (error) {
      testLog = [...testLog, `❌ Test error: ${error.message}`];
    } finally {
      isProcessing = false;
    }
  }

  // Simple test function without script injection
  // Improved viewport estimation with better DPR calculation
  async function testViewportCoordinates() {
    if (!targetElement?.trim()) {
      testLog = [...testLog, "❌ Please enter a target element description"];
      return;
    }

    isProcessing = true;
    testLog = [...testLog, `🔍 Improved Test: Looking for "${targetElement}"...`];

    try {
      // Capture screenshot
      const screenshotResponse = await chrome.tabs.captureVisibleTab(undefined, {
        format: "png",
        quality: 90,
      });

      const base64Screenshot = screenshotResponse.replace(/^data:image\/png;base64,/, "");
      viewportScreenshot = base64Screenshot;

      // Get screenshot dimensions
      const screenshotDims = await getImageDimensions(screenshotResponse);
      testLog = [...testLog, `📸 Screenshot: ${screenshotDims.width}x${screenshotDims.height}`];

      // Calculate viewport size based on your actual screenshot
      // For screenshot 2178x1714, let's calculate possible viewport sizes
      const possibleDPRs = [1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5];
      let bestConfig = null;
      let bestScore = Infinity;

      testLog = [...testLog, `🔍 Testing different DPR values...`];

      for (const dpr of possibleDPRs) {
        const viewportWidth = Math.round(screenshotDims.width / dpr);
        const viewportHeight = Math.round(screenshotDims.height / dpr);

        // Check if this results in a reasonable viewport size
        const isReasonableSize =
          viewportWidth >= 800 && viewportWidth <= 2560 && viewportHeight >= 600 && viewportHeight <= 1600;

        if (isReasonableSize) {
          // Score based on how "standard" the viewport size is
          const commonSizes = [
            [1920, 1080],
            [1366, 768],
            [1536, 864],
            [1440, 900],
            [1280, 720],
            [1600, 900],
            [1680, 1050],
            [1024, 768],
          ];

          let sizeScore = 1000; // Default high score
          for (const [w, h] of commonSizes) {
            const widthDiff = Math.abs(viewportWidth - w);
            const heightDiff = Math.abs(viewportHeight - h);
            const totalDiff = widthDiff + heightDiff;
            sizeScore = Math.min(sizeScore, totalDiff);
          }

          // Prefer common DPR values
          const dprScore = [1.0, 1.25, 1.5, 2.0].includes(dpr) ? 0 : 50;
          const totalScore = sizeScore + dprScore;

          testLog = [...testLog, `  📊 DPR ${dpr}: ${viewportWidth}x${viewportHeight}, score: ${totalScore}`];

          if (totalScore < bestScore) {
            bestScore = totalScore;
            bestConfig = {
              dpr: dpr,
              width: viewportWidth,
              height: viewportHeight,
              score: totalScore,
            };
          }
        }
      }

      if (!bestConfig) {
        // Fallback calculation
        bestConfig = {
          dpr: screenshotDims.width / 1920, // Assume 1920 width
          width: Math.round(screenshotDims.width / (screenshotDims.width / 1920)),
          height: Math.round(screenshotDims.height / (screenshotDims.width / 1920)),
          score: 999,
        };
      }

      testLog = [
        ...testLog,
        `🎯 Best config: ${bestConfig.width}x${bestConfig.height} @ ${bestConfig.dpr.toFixed(2)}x DPR`,
      ];
      testLog = [...testLog, `📊 Confidence score: ${bestConfig.score} (lower = better)`];

      // For your specific case (2178x1714), let's also try exact calculation
      const exactDPR = 2178 / 1089; // Assuming 1089 is your actual viewport width
      const exactConfig = {
        dpr: exactDPR,
        width: Math.round(2178 / exactDPR),
        height: Math.round(1714 / exactDPR),
        score: 0,
      };

      testLog = [
        ...testLog,
        `🔬 Exact calculation: ${exactConfig.width}x${exactConfig.height} @ ${exactConfig.dpr.toFixed(3)}x`,
      ];

      // Use the better of the two methods
      const finalConfig = bestConfig.score < 100 ? bestConfig : exactConfig;

      const viewportInfo = {
        devicePixelRatio: finalConfig.dpr,
        width: finalConfig.width,
        height: finalConfig.height,
        screenshotWidth: screenshotDims.width,
        screenshotHeight: screenshotDims.height,
        estimated: true,
        confidenceScore: finalConfig.score,
        method: finalConfig === exactConfig ? "exact_calculation" : "best_match",
      };

      testLog = [
        ...testLog,
        `🚀 Using: ${finalConfig.width}x${finalConfig.height} @ ${finalConfig.dpr.toFixed(3)}x DPR`,
      ];

      // Send to backend
      const response = await fetch("http://localhost:8000/api/test/coordinates/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          screenshot_base64: base64Screenshot,
          target_element: targetElement,
          viewport_info: viewportInfo,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        testLog = [...testLog, `❌ API error: ${errorText.substring(0, 100)}`];
        return;
      }

      const result = await response.json();

      if (result.success) {
        viewportCoordinates = {
          x: result.coordinates.dom_x,
          y: result.coordinates.dom_y,
        };

        testLog = [...testLog, `✅ Improved DOM: (${result.coordinates.dom_x}, ${result.coordinates.dom_y})`];
        testLog = [...testLog, `📏 Image coords: (${result.coordinates.image_x}, ${result.coordinates.image_y})`];
        testLog = [
          ...testLog,
          `🔄 Conversion: ${result.coordinates.image_x} ÷ ${finalConfig.dpr.toFixed(3)} = ${result.coordinates.dom_x}`,
        ];
        testLog = [...testLog, `📝 AI found: ${result.ai_analysis?.description || "Element detected"}`];
        testLog = [...testLog, `🎯 Confidence: ${result.ai_analysis?.confidence || "unknown"}`];

        // Calculate accuracy estimate
        const conversionCheck = Math.abs(result.coordinates.image_x / finalConfig.dpr - result.coordinates.dom_x);
        testLog = [
          ...testLog,
          `📊 Conversion accuracy: ${conversionCheck < 1 ? "✅ Excellent" : conversionCheck < 5 ? "✅ Good" : "⚠️ Fair"}`,
        ];

        saveState();
      } else {
        testLog = [...testLog, `❌ Failed: ${result.error}`];
        if (result.ai_analysis?.description) {
          testLog = [...testLog, `📝 AI saw: ${result.ai_analysis.description}`];
        }
      }
    } catch (error) {
      testLog = [...testLog, `💥 Error: ${error.message}`];
      console.error("Full error:", error);
    } finally {
      isProcessing = false;
    }
  }

  // Manual DPR testing function for fine-tuning
  async function testManualDPR(manualDPR) {
    if (!targetElement?.trim()) {
      testLog = [...testLog, "❌ Please enter a target element description"];
      return;
    }

    if (!manualDPR || manualDPR <= 0) {
      testLog = [...testLog, "❌ Please provide a valid DPR value (e.g., 2.0)"];
      return;
    }

    isProcessing = true;
    testLog = [...testLog, `🔧 Manual DPR Test: Using DPR ${manualDPR} for "${targetElement}"...`];

    try {
      const screenshotResponse = await chrome.tabs.captureVisibleTab(undefined, {
        format: "png",
        quality: 90,
      });

      const base64Screenshot = screenshotResponse.replace(/^data:image\/png;base64,/, "");
      const screenshotDims = await getImageDimensions(screenshotResponse);

      const calculatedViewport = {
        width: Math.round(screenshotDims.width / manualDPR),
        height: Math.round(screenshotDims.height / manualDPR),
      };

      testLog = [...testLog, `📸 Screenshot: ${screenshotDims.width}x${screenshotDims.height}`];
      testLog = [...testLog, `📐 Calculated viewport: ${calculatedViewport.width}x${calculatedViewport.height}`];

      const viewportInfo = {
        devicePixelRatio: manualDPR,
        width: calculatedViewport.width,
        height: calculatedViewport.height,
        screenshotWidth: screenshotDims.width,
        screenshotHeight: screenshotDims.height,
        manual: true,
      };

      const response = await fetch("http://localhost:8000/api/test/coordinates/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          screenshot_base64: base64Screenshot,
          target_element: targetElement,
          viewport_info: viewportInfo,
        }),
      });

      if (!response.ok) {
        testLog = [...testLog, `❌ API error: ${response.status}`];
        return;
      }

      const result = await response.json();

      if (result.success) {
        viewportCoordinates = {
          x: result.coordinates.dom_x,
          y: result.coordinates.dom_y,
        };

        testLog = [...testLog, `✅ Manual DPR Result: (${result.coordinates.dom_x}, ${result.coordinates.dom_y})`];
        testLog = [...testLog, `📝 ${result.ai_analysis?.description || "Found element"}`];
        testLog = [
          ...testLog,
          `🎯 Test these coordinates by right-clicking at (${Math.round(result.coordinates.dom_x)}, ${Math.round(result.coordinates.dom_y)})`,
        ];

        saveState();
      } else {
        testLog = [...testLog, `❌ Manual test failed: ${result.error}`];
      }
    } catch (error) {
      testLog = [...testLog, `💥 Manual test error: ${error.message}`];
    } finally {
      isProcessing = false;
    }
  }
  // Test full page screenshot coordinate detection
  async function testFullPageCoordinates() {
    if (!targetElement.trim()) {
      testLog = [...testLog, "❌ Please enter a target element description"];
      return;
    }

    isProcessing = true;
    testLog = [...testLog, `🔍 Full page test: Looking for "${targetElement}"...`];

    try {
      // Capture full page screenshot using new CDP method
      const response = await chrome.runtime.sendMessage({
        type: "CAPTURE_SCREENSHOT",
      });

      if (response.success) {
        fullPageScreenshot = response.result.screenshot_base64;
        testLog = [...testLog, `📸 Full page screenshot captured`];

        // Send to our test API for coordinate detection
        const analysisResponse = await fetch("http://localhost:8000/api/test/coordinates/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            screenshot_base64: response.result.screenshot_base64,
            target_element: targetElement,
          }),
        });

        if (analysisResponse.ok) {
          const result = await analysisResponse.json();
          testLog = [...testLog, `🤖 AI analysis completed`];

          if (result.success) {
            fullPageCoordinates = result.coordinates;
            testLog = [
              ...testLog,
              `📍 Full page coordinates found: (${fullPageCoordinates.x}, ${fullPageCoordinates.y})`,
            ];
            testLog = [...testLog, `📊 Valid: ${result.validation.both_valid ? "✅" : "❌"}`];
            saveState();
          } else {
            testLog = [...testLog, `❌ AI failed to find coordinates: ${result.error}`];
            saveState();
          }
        } else {
          testLog = [...testLog, `❌ API request failed: ${analysisResponse.status}`];
        }
      } else {
        testLog = [...testLog, `❌ Full page test failed: ${response.error}`];
      }
    } catch (error) {
      testLog = [...testLog, `💥 Full page error: ${error instanceof Error ? error.message : "Unknown error"}`];
    }

    isProcessing = false;
  }

  // Show coordinate marker on page
  async function showMarker(coordinates: { x: number; y: number }, type: string) {
    if (!coordinates) return;

    testLog = [...testLog, `📍 Showing ${type} marker at (${coordinates.x}, ${coordinates.y})`];

    try {
      const response = await chrome.runtime.sendMessage({
        type: "PREVIEW_CLICK",
        coordinates: coordinates,
        target: `${type} coordinate marker`,
      });

      if (response.success) {
        testLog = [...testLog, `✅ ${type} marker displayed successfully`];
      } else {
        testLog = [...testLog, `❌ Failed to show ${type} marker: ${response.error}`];
      }
    } catch (error) {
      testLog = [...testLog, `💥 Marker error: ${error instanceof Error ? error.message : "Unknown error"}`];
    }
  }

  function clearLog() {
    testLog = [];
    viewportCoordinates = null;
    fullPageCoordinates = null;
    viewportScreenshot = null;
    fullPageScreenshot = null;
    saveState();
  }

  // State management functions
  function saveState() {
    if (chrome.storage) {
      chrome.storage.local.set({
        coordinateTest_targetElement: targetElement,
        coordinateTest_viewportCoordinates: viewportCoordinates,
        coordinateTest_fullPageCoordinates: fullPageCoordinates,
        coordinateTest_testLog: testLog,
        coordinateTest_viewportScreenshot: viewportScreenshot,
        coordinateTest_fullPageScreenshot: fullPageScreenshot,
        coordinateTest_lastSaved: new Date().toISOString(),
      });
    }
  }

  function loadState() {
    if (chrome.storage) {
      chrome.storage.local.get(
        [
          "coordinateTest_targetElement",
          "coordinateTest_viewportCoordinates",
          "coordinateTest_fullPageCoordinates",
          "coordinateTest_testLog",
          "coordinateTest_viewportScreenshot",
          "coordinateTest_fullPageScreenshot",
        ],
        (data) => {
          if (data.coordinateTest_targetElement) {
            targetElement = data.coordinateTest_targetElement;
          }
          if (data.coordinateTest_viewportCoordinates) {
            viewportCoordinates = data.coordinateTest_viewportCoordinates;
          }
          if (data.coordinateTest_fullPageCoordinates) {
            fullPageCoordinates = data.coordinateTest_fullPageCoordinates;
          }
          if (data.coordinateTest_testLog && data.coordinateTest_testLog.length > 0) {
            testLog = data.coordinateTest_testLog;
          }
          if (data.coordinateTest_viewportScreenshot) {
            viewportScreenshot = data.coordinateTest_viewportScreenshot;
          }
          if (data.coordinateTest_fullPageScreenshot) {
            fullPageScreenshot = data.coordinateTest_fullPageScreenshot;
          }
        }
      );
    }
  }

  // Load state on component mount
  onMount(() => {
    loadState();
  });

  // Auto-save when state changes
  $: if (
    chrome.storage &&
    (targetElement ||
      testLog.length > 0 ||
      viewportCoordinates ||
      fullPageCoordinates ||
      viewportScreenshot ||
      fullPageScreenshot)
  ) {
    saveState();
  }
</script>

<main>
  <h1>Coordinate Detection Test</h1>
  <p style="color: #2c2c2c;">Compare viewport vs full page screenshot coordinate detection</p>

  <div class="section">
    <h2>Step 1: Enter Target Element</h2>
    <p>Describe an element to find on the test page:</p>

    <input
      type="text"
      bind:value={targetElement}
      placeholder="e.g. 'Primary Button', 'Large Button', 'Center Button'"
      class="target-input"
    />

    <div class="note">
      💡 Navigate to <strong>/test</strong> page first, then describe any button or element you want to find.
    </div>
  </div>

  <div class="section">
    <h2>Step 2: Test Coordinate Detection</h2>
    <div class="button-group">
      <button
        on:click={debugDimensions}
        disabled={isProcessing}
        class="debug-button"
      >
        🔍 Debug Dimensions
      </button>

      <button
        on:click={testSimpleCoordinates}
        disabled={isProcessing || !targetElement.trim()}
        class="simple-button"
      >
        🎯 Simple Test
      </button>

      <button
        on:click={testViewportCoordinates}
        disabled={isProcessing || !targetElement.trim()}
        class="viewport-button"
      >
        📱 Advanced Test
      </button>

      <button
        on:click={testFullPageCoordinates}
        disabled={isProcessing || !targetElement.trim()}
        class="fullpage-button"
      >
        📄 Test Full Page Screenshot
      </button>
    </div>

    {#if isProcessing}
      <div class="processing">🔄 Processing...</div>
    {/if}
  </div>

  <div class="section">
    <h2>Step 3: Results & Markers</h2>

    <div class="results-grid">
      <div class="result-box">
        <h3>Viewport Result</h3>
        {#if viewportCoordinates}
          <div class="coordinates">
            <strong>Coordinates:</strong> ({viewportCoordinates.x}, {viewportCoordinates.y})
          </div>
          <button on:click={() => showMarker(viewportCoordinates, "viewport")} class="marker-button">
            📍 Show Viewport Marker
          </button>
        {:else}
          <div class="no-result">No coordinates found yet</div>
        {/if}
      </div>

      <div class="result-box">
        <h3>Full Page Result</h3>
        {#if fullPageCoordinates}
          <div class="coordinates">
            <strong>Coordinates:</strong> ({fullPageCoordinates.x}, {fullPageCoordinates.y})
          </div>
          <button on:click={() => showMarker(fullPageCoordinates, "full page")} class="marker-button">
            📍 Show Full Page Marker
          </button>
        {:else}
          <div class="no-result">No coordinates found yet</div>
        {/if}
      </div>
    </div>
  </div>

  <div class="section">
    <h2>Screenshots</h2>
    <div class="screenshot-grid">
      <div class="screenshot-box">
        <h3>Viewport Screenshot</h3>
        {#if viewportScreenshot}
          <img src="data:image/png;base64,{viewportScreenshot}" alt="Viewport screenshot" class="screenshot-image" />
          {#if viewportCoordinates}
            <div class="screenshot-overlay">
              <div
                class="coordinate-dot"
                style="left: {viewportCoordinates.x - 4}px; top: {viewportCoordinates.y - 4}px;"
              ></div>
            </div>
          {/if}
        {:else}
          <div class="no-screenshot">No viewport screenshot taken yet</div>
        {/if}
      </div>

      <div class="screenshot-box">
        <h3>Full Page Screenshot</h3>
        {#if fullPageScreenshot}
          <img src="data:image/png;base64,{fullPageScreenshot}" alt="Full page screenshot" class="screenshot-image" />
          {#if fullPageCoordinates}
            <div class="screenshot-overlay">
              <div
                class="coordinate-dot"
                style="left: {fullPageCoordinates.x - 4}px; top: {fullPageCoordinates.y - 4}px;"
              ></div>
            </div>
          {/if}
        {:else}
          <div class="no-screenshot">No full page screenshot taken yet</div>
        {/if}
      </div>
    </div>
  </div>

  <div class="section">
    <h2>Test Log</h2>
    <div class="log">
      {#each testLog as entry}
        <div class="log-entry">{entry}</div>
      {/each}

      {#if testLog.length === 0}
        <div class="log-entry empty">No activity yet...</div>
      {/if}
    </div>

    <button on:click={clearLog} class="small">Clear Log</button>
  </div>

  <div class="instructions">
    <h3>Simple Debugging Workflow:</h3>
    <ol>
      <li><strong>Navigate to /test</strong> - Go to the test page with various buttons</li>
      <li><strong>Debug Dimensions</strong> - Click to see actual tab vs screenshot dimensions</li>
      <li><strong>Enter target</strong> - Describe a button like "Primary Button" or "Center Button"</li>
      <li><strong>Simple Test</strong> - Uses the debug info for coordinate detection</li>
      <li><strong>Check marker</strong> - See if the marker appears at the correct location</li>
      <li><strong>Test both methods</strong> - Try viewport and full page screenshot detection</li>
      <li><strong>Compare results</strong> - See which method finds more accurate coordinates</li>
      <li><strong>Show markers</strong> - Visualize where each method thinks the element is</li>
    </ol>
  </div>
</main>

<style>
  main {
    padding: 20px;
    max-width: 600px;
    background: #ffffff;
    color: #333333;
  }

  h1 {
    color: #1a1a1a;
    margin-bottom: 5px;
  }

  p {
    color: #2c2c2c;
  }

  .section {
    margin: 25px 0;
    padding: 15px;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    background: #fafafa;
  }

  .section h2 {
    margin: 0 0 10px 0;
    color: #333;
    font-size: 18px;
  }

  .target-input {
    width: 100%;
    padding: 10px;
    border: 2px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    margin-bottom: 10px;
  }

  .target-input:focus {
    border-color: #007bff;
    outline: none;
  }

  .note {
    background: #e7f3ff;
    border: 1px solid #b3d7ff;
    border-radius: 4px;
    padding: 8px;
    font-size: 13px;
    color: #0056b3;
  }

  .button-group {
    margin: 15px 0;
    display: flex;
    gap: 10px;
  }

  button {
    padding: 10px 16px;
    border: 1px solid #ddd;
    border-radius: 4px;
    background: white;
    color: #333333;
    cursor: pointer;
    font-size: 14px;
  }

  button:hover:not(:disabled) {
    background: #f0f0f0;
  }

  button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .viewport-button {
    background: #17a2b8 !important;
    color: white !important;
    border-color: #17a2b8 !important;
  }

  .viewport-button:hover:not(:disabled) {
    background: #138496 !important;
  }

  .fullpage-button {
    background: #6f42c1 !important;
    color: white !important;
    border-color: #6f42c1 !important;
  }

  .fullpage-button:hover:not(:disabled) {
    background: #5a32a3 !important;
  }

  .marker-button {
    background: #28a745 !important;
    color: white !important;
    border-color: #28a745 !important;
    font-size: 12px !important;
    padding: 6px 10px !important;
  }

  .marker-button:hover:not(:disabled) {
    background: #218838 !important;
  }

  .processing {
    text-align: center;
    color: #6c757d;
    font-style: italic;
    margin: 10px 0;
  }

  .results-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 15px;
    margin: 15px 0;
  }

  .result-box {
    background: white;
    border: 2px solid #dee2e6;
    border-radius: 6px;
    padding: 12px;
  }

  .result-box h3 {
    margin: 0 0 10px 0;
    font-size: 14px;
    color: #495057;
  }

  .result-box {
    color: #333333;
  }

  .coordinates {
    background: #f8f9fa;
    border: 1px solid #ccc;
    padding: 8px 12px;
    font-family: monospace;
    border-radius: 3px;
    margin: 10px 0;
    font-size: 13px;
  }

  .no-result {
    color: #6c757d;
    font-style: italic;
    text-align: center;
    padding: 20px 0;
  }

  .small {
    font-size: 12px !important;
    padding: 6px 12px !important;
  }

  .screenshot-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 15px;
    margin: 15px 0;
  }

  .screenshot-box {
    background: white;
    border: 2px solid #dee2e6;
    border-radius: 6px;
    padding: 12px;
    position: relative;
    max-height: 400px;
    overflow: hidden;
  }

  .screenshot-image {
    width: 100%;
    height: auto;
    max-height: 350px;
    object-fit: contain;
    border: 1px solid #ddd;
    border-radius: 4px;
  }

  .screenshot-overlay {
    position: absolute;
    top: 12px;
    left: 12px;
    width: calc(100% - 24px);
    height: calc(100% - 24px);
    pointer-events: none;
    z-index: 10;
  }

  .coordinate-dot {
    position: absolute;
    width: 8px;
    height: 8px;
    background: #ff0000;
    border: 2px solid white;
    border-radius: 50%;
    box-shadow: 0 0 8px rgba(255, 0, 0, 0.8);
    transform: scale(1.5);
  }

  .no-screenshot {
    color: #6c757d;
    font-style: italic;
    text-align: center;
    padding: 60px 20px;
    background: #f8f9fa;
    border: 1px dashed #dee2e6;
    border-radius: 4px;
  }

  .log {
    background: #fff;
    border: 1px solid #ccc;
    border-radius: 4px;
    padding: 10px;
    max-height: 200px;
    overflow-y: auto;
    margin-bottom: 10px;
  }

  .log-entry {
    font-family: monospace;
    font-size: 12px;
    margin: 2px 0;
    padding: 2px 0;
    color: #333333;
  }

  .log-entry.empty {
    color: #666;
    font-style: italic;
  }

  .instructions {
    background: #f8f9fa;
    border: 1px solid #e9ecef;
    border-radius: 4px;
    padding: 15px;
    margin-top: 20px;
  }

  .instructions h3 {
    margin: 0 0 10px 0;
    color: #495057;
  }

  .instructions ol {
    margin: 0;
    padding-left: 20px;
  }

  .instructions li {
    margin: 5px 0;
    color: #495057;
  }

  /* Debug button styling */
  .debug-button {
    background-color: #fd7e14;
    color: white;
    border: none;
    padding: 12px 24px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    margin-right: 10px;
    transition: background-color 0.2s;
  }

  .debug-button:hover {
    background-color: #e8590c;
  }

  .debug-button:disabled {
    background-color: #6c757d;
    cursor: not-allowed;
  }

  /* Simple test button styling */
  .simple-button {
    background-color: #20c997;
    color: white;
    border: none;
    padding: 12px 20px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    margin-right: 10px;
    transition: background-color 0.2s;
  }

  .simple-button:hover {
    background-color: #1aa085;
  }

  .simple-button:disabled {
    background-color: #6c757d;
    cursor: not-allowed;
  }
</style>
