# Vision Web Automation Chrome Extension

A Chrome extension that provides AI-powered vision-based web automation capabilities. This extension can analyze web pages using computer vision and perform automated actions like clicking, typing, and hovering based on natural language descriptions.

## Features

- 🎯 **Vision-to-Click Pipeline** - Complete automation from natural language → AI vision analysis → precise coordinate clicking
- 🤖 **AI-Powered Element Detection** - Uses computer vision API to locate elements by description (e.g., "Sign In button", "Search field")
- 🖱️ **Advanced Mouse Simulation** - Enhanced click sequences including mousedown/up, click, double-click, and direct method calls
- 📍 **Smart Coordinate System** - Automatic conversion between page and viewport coordinates with scroll offset handling
- 📝 **Automated Text Input** - AI-guided typing in form fields with proper focus and event triggering
- 🧪 **Testing & Debug Tools** - Built-in coordinate capture, click testing, and real-time action logging
- 💾 **Persistent State Management** - Maintains form data, coordinates, and session state across popup interactions
- ⚡ **Content Script Architecture** - Reliable DOM event simulation without Chrome debugger dependency

## Project Structure

```
untitled/
├── extension/                 # Chrome extension code
│   ├── src/
│   │   ├── App.svelte              # Main app with routing
│   │   ├── background.ts           # Background service worker
│   │   ├── content.ts             # Content script for DOM interaction
│   │   ├── visionService.ts       # API service for vision requests
│   │   ├── selector.ts            # Element selector utilities
│   │   └── routes/
│   │       ├── app/+page.svelte   # App page
│   │       ├── archieve/+page.svelte # Archive page
│   │       ├── vision/+page.svelte   # Main vision automation UI
│   │       └── test/+page.svelte     # Coordinate testing interface
│   ├── manifest.json              # Chrome extension manifest
│   └── README.md                 # Original template README
├── client/                    # Client application
└── server/                    # Server application
```

## Core Automation Workflow

### Vision-to-Action Pipeline
1. **📸 Screenshot Capture** - Extension captures current tab screenshot via Chrome API
2. **🧠 AI Vision Analysis** - Screenshot + target description sent to FastAPI backend
3. **📍 Coordinate Extraction** - AI returns precise (x,y) coordinates of target element
4. **🖱️ Action Execution** - Extension performs click/type/hover at returned coordinates
5. **✅ Feedback Loop** - Real-time success/failure feedback with visual confirmation

```mermaid
graph LR
    A[User Input: "Click login button"] --> B[Capture Screenshot]
    B --> C[Send to Vision API]
    C --> D[AI Returns Coordinates]
    D --> E[Execute Click at (x,y)]
    E --> F[Visual Feedback]
```

### Key Innovation: Coordinate-Based Automation
Unlike traditional web automation that relies on DOM selectors, this extension uses **visual coordinates** making it:
- ✅ **Resilient to DOM changes** - Works even when element IDs/classes change
- ✅ **Cross-framework compatible** - Works with React, Vue, vanilla HTML, SPAs
- ✅ **Human-like interaction** - Clicks exactly where a human would click
- ✅ **AI-powered targeting** - Finds elements by visual appearance and context

## Architecture

### Backend API Integration
- **FastAPI Backend**: Connects to `http://localhost:8000`
- **Vision Analysis**: `POST /api/automation/analyze-screenshot/`
- **Action Execution**: `POST /api/automation/execute-step/`

### Chrome Extension Components

1. **Background Script** (`extension/src/background.ts`)
   - Handles vision API requests
   - Manages screenshot capture
   - Routes messages between components
   - Performs browser actions via content script

2. **Content Script** (`extension/src/content.ts`)
   - DOM manipulation and event simulation
   - Coordinate-based element detection
   - Mouse event generation (click, double-click, hover)
   - Click coordinate capture for testing

3. **Popup UI** (`extension/src/App.svelte` + routes)
   - Vision automation interface
   - Form state persistence
   - Real-time action feedback
   - Test and debugging tools

## Key Implementation Details

### Coordinate System
- **Page Coordinates**: Captured using `event.pageX/pageY` (includes scroll offset)
- **Viewport Coordinates**: Converted for `elementFromPoint()` using scroll offset
- **Scroll Handling**: Automatic conversion between coordinate systems

```javascript
// Convert page coordinates to viewport coordinates
const viewportX = pageX - window.pageXOffset;
const viewportY = pageY - window.pageYOffset;
```

### Mouse Event Simulation
Enhanced event sequence for reliable clicking:

```javascript
const events = [
  new MouseEvent('mousedown', { clientX, clientY, button: 0 }),
  new MouseEvent('mouseup', { clientX, clientY, button: 0 }),
  new MouseEvent('click', { clientX, clientY, button: 0 }),
  new MouseEvent('dblclick', { clientX, clientY, button: 0 }) // Added for compatibility
];

// Also includes direct method call as fallback
element.click();
```

### State Persistence
Uses Chrome storage to maintain state across popup sessions:
- Form input values
- Last captured coordinates
- Action results and logs
- Listening states

## Development Session Summary (Current)

### Major Achievements
1. **🎯 Vision API to Coordinate Translation** - Successfully integrated AI vision analysis with precise coordinate-based clicking
2. **🤖 End-to-End Automation Pipeline** - Complete workflow from natural language description → screenshot analysis → coordinate extraction → automated click execution
3. **🖱️ Enhanced Mouse Event Simulation** - Implemented double-click support and comprehensive event sequences for reliable element interaction
4. **🔧 Coordinate System Mastery** - Solved scroll offset handling and viewport coordinate conversion for accurate element targeting
5. **⚡ Content Script Optimization** - Removed unreliable Chrome debugger API, switched to pure DOM event approach
6. **🧪 Robust Testing Infrastructure** - Built coordinate capture and testing tools for debugging and validation

### Technical Challenges Solved

#### 1. **Popup Interference Issue**
- **Problem**: Clicks were being intercepted by extension popup
- **Solution**: Auto-close popup before performing actions with 500ms delay

#### 2. **Coordinate System Mismatch**
- **Problem**: Saved coordinates didn't work after scrolling
- **Solution**: Use page coordinates for storage, convert to viewport coordinates for execution

#### 3. **Chrome Debugger API Reliability**
- **Problem**: Debugger API was unreliable and caused build issues
- **Solution**: Switched to pure DOM events via content script

#### 4. **Double-Click Requirements**
- **Problem**: Some elements required double-clicks to activate
- **Solution**: Added complete mouse event sequence including `dblclick` events

#### 5. **Async Message Handling**
- **Problem**: Build errors with async message listeners
- **Solution**: Reverted to synchronous message handling with promise-based responses

### Files Modified Today
- `extension/src/content.ts` - Major refactoring for coordinate handling and double-click support
- `extension/src/background.ts` - Removed debugger API, content script-only approach
- `extension/manifest.json` - Removed debugger permission
- `extension/src/routes/test/+page.svelte` - Enhanced test interface
- `extension/src/routes/vision/+page.svelte` - UI improvements and state persistence

## API Integration

### Screenshot Analysis Request
```json
{
  "screenshot_base64": "base64_image_data",
  "target_description": "Sign In button",
  "viewport_width": 1920,
  "viewport_height": 1080
}
```

### Action Execution Request
```json
{
  "step_type": "click",
  "target_description": "Search button",
  "screenshot_base64": "base64_image_data",
  "viewport_width": 1920,
  "viewport_height": 1080,
  "text": "optional_text_for_typing"
}
```

## Testing & Debugging

### Test Interface (`/test` route)
- Click coordinate capture with visual feedback
- Save/test coordinate functionality
- Real-time action logging
- Cross-hair cursor during capture mode

### Console Logging
Comprehensive logging for debugging:
- `🖱️` Coordinate click attempts
- `🔄` Coordinate conversions
- `🎯` Element detection results
- `✅` Successful event dispatching
- `❌` Error conditions

## Permissions Required

```json
{
  "permissions": ["activeTab", "storage", "scripting", "tabs"],
  "host_permissions": ["<all_urls>", "http://localhost:8000/*"]
}
```

## Building & Installation

1. **Navigate to extension directory**:
   ```bash
   cd extension/
   ```

2. **Build the extension**:
   ```bash
   pnpm build
   ```

3. **Load in Chrome**:
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `extension/` directory

4. **Start Backend** (required):
   ```bash
   # Start your FastAPI backend on localhost:8000
   # with vision analysis endpoints
   ```

## Usage

### Vision Automation
1. Navigate to target webpage
2. Open extension popup → Vision tab
3. Enter element description (e.g., "Sign In button")
4. Choose action: Find, Click, Type, or Hover
5. Extension captures screenshot and sends to AI
6. AI returns coordinates, extension performs action

### Manual Testing
1. Open extension popup → Test tab
2. Click "Start Listening"
3. Click target element on webpage
4. Coordinates are captured and saved
5. Click "Click at Saved Coordinates" to test

## Known Limitations

1. **Bot Detection**: DOM events may be detected by sophisticated anti-bot systems
2. **Element Visibility**: Only works with elements currently in viewport
3. **Cross-Origin**: Limited by Chrome's cross-origin policies
4. **API Dependency**: Requires external vision API to be running

## Development History

### Session 1: Initial Setup & Vision Integration
- Set up Chrome extension with Svelte
- Integrated FastAPI vision backend
- Basic coordinate clicking functionality

### Session 2: Routing & UI Enhancement  
- Added svelte-spa-router for navigation
- Created multiple pages (App, Archive, Vision, Test)
- Enhanced UI with better styling and feedback

### Session 3: Click Functionality & Debugging (Current)
- Fixed coordinate-based clicking issues
- Implemented double-click support
- Removed Chrome debugger dependency
- Added comprehensive testing interface
- Enhanced error handling and state persistence

## Future Enhancements

- [ ] Implement scroll-to-element functionality
- [ ] Add element highlighting before actions
- [ ] Support for iframe interactions  
- [ ] Batch action sequences
- [ ] Export/import of automation workflows
- [ ] Enhanced error recovery mechanisms

## Troubleshooting

### "No element found at coordinates"
- Ensure element is visible in current viewport
- Check if page has scrolled since coordinate capture
- Verify popup is not interfering with click detection

### Vision API connection issues  
- Confirm FastAPI backend is running on `localhost:8000`
- Check network permissions and CORS settings
- Verify API endpoint responses in browser console

### Extension not responding
- Reload extension in `chrome://extensions/`
- Check browser console for error messages
- Verify content script injection on target pages

---

*Built with Svelte, TypeScript, and Chrome Extension Manifest V3*
*Last updated: 2025-09-03*