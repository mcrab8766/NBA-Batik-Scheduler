# Batik Scheduler - VSCode Setup & Run Guide

## Quick Start (2 minutes)

### Prerequisites
- **Node.js 18+** with npm
- **VSCode** (any modern version)

### 1. Get the Code

The project is located at `/mnt/agents/output/app/`. Copy this entire folder to your local machine, or if you're working directly in the sandbox, it's ready to use.

```bash
# The project structure looks like this:
app/
├── dist/              # Production build (pre-built)
├── src/
│   ├── types/         # All TypeScript types
│   ├── lib/           # Store, scheduler, persistence
│   ├── components/    # All UI components
│   ├── App.tsx        # Main app component
│   ├── main.tsx       # Entry point
│   └── index.css      # Global styles
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

### 2. Install Dependencies

Open the project folder in VSCode, then open a terminal (`` Ctrl+` ``):

```bash
cd app
npm install
```

This installs:
- React 18 + TypeScript + Vite
- Tailwind CSS + shadcn/ui components
- Zustand (state management)
- xlsx (Excel import/export)
- date-fns (date handling)
- framer-motion (animations)
- lucide-react (icons)

### 3. Run the Development Server

```bash
npm run dev
```

The app will open at **`http://localhost:5173`** (Vite default).

### 4. Build for Production

```bash
npm run build
```

This creates a `dist/` folder with static files you can deploy anywhere.

---

## VSCode Recommended Setup

### Extensions to Install

Open VSCode Extensions panel (`Ctrl+Shift+X`) and install:

| Extension | Publisher | Why |
|-----------|-----------|-----|
| **ESLint** | Microsoft | JavaScript/TypeScript linting |
| **Prettier** | Prettier | Code formatting |
| **Tailwind CSS IntelliSense** | Tailwind Labs | Autocomplete Tailwind classes |
| **Error Lens** | Alexander | Show errors inline |

### VSCode Settings

Add these to your `.vscode/settings.json` (create the `.vscode` folder if needed):

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "typescript.preferences.importModuleSpecifier": "relative",
  "tailwindCSS.includeLanguages": {
    "typescript": "javascript",
    "typescriptreact": "javascript"
  }
}
```

### Create Launch Configuration

Create `.vscode/launch.json` for debugging:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Chrome",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:5173",
      "webRoot": "${workspaceFolder}/src",
      "sourceMapPathOverrides": {
        "webpack:///src/*": "${webRoot}/*"
      }
    }
  ]
}
```

---

## How to Run (All Methods)

### Method 1: VSCode Integrated Terminal (Recommended)

```bash
# Open terminal in VSCode: Ctrl+`
cd app
npm install
npm run dev
```

Then press `Ctrl+Click` on the `http://localhost:5173` link in the terminal output.

### Method 2: VSCode Tasks

Create `.vscode/tasks.json`:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "Run Dev Server",
      "type": "shell",
      "command": "npm run dev",
      "group": {
        "kind": "build",
        "isDefault": true
      },
      "presentation": {
        "echo": true,
        "reveal": "always",
        "focus": false,
        "panel": "shared"
      }
    },
    {
      "label": "Build",
      "type": "shell",
      "command": "npm run build",
      "group": "build"
    }
  ]
}
```

Then run: `Ctrl+Shift+P` → "Run Task" → "Run Dev Server"

### Method 3: Standalone (No VSCode)

```bash
cd app
npm install
npm run build
npx serve dist
```

This serves the built app at `http://localhost:3000`.

---

## Architecture Overview

### File Structure

```
src/
├── types/index.ts              # All TypeScript interfaces & defaults
├── lib/
│   ├── store.ts               # Zustand store (state + actions)
│   ├── scheduler.ts           # Heuristic scheduler (pure function)
│   └── persistence.ts         # Excel import/export
├── components/
│   ├── ToastContainer.tsx     # Toast notifications
│   ├── ColorPicker.tsx        # HSV color picker with canvas
│   ├── OrderFormDialog.tsx    # Add/Edit order form
│   ├── IncidentFormDialog.tsx # Add incident form
│   ├── DecisionDialog.tsx     # Deadline decision dialog
│   ├── SettingsPanel.tsx      # Settings modal
│   ├── OrdersView.tsx         # Orders list + table
│   ├── IncidentsView.tsx      # Incidents grid
│   ├── ScheduleView.tsx       # Production schedule display
│   └── WarningsView.tsx       # Deadline warnings dashboard
├── App.tsx                     # Root layout + sidebar + routing
├── main.tsx                    # Entry point
└── index.css                   # Tailwind + custom styles
```

### Key Design Decisions

1. **Pure Scheduler Function** (`scheduler.ts`):
   - NEVER mutates input orders
   - Uses `Map<string, number>` for internal remaining-meters tracking
   - Skips weekends automatically
   - Weather condition properly passed through
   - Immutable: always returns fresh `ProductionSchedule`

2. **Zustand Store** (`store.ts`):
   - Replaces all global mutable singletons from Python
   - Persists to localStorage automatically
   - All actions are typed and validated

3. **Excel Import/Export** (`persistence.ts`):
   - Flat columns (no JSON-in-cells)
   - Import validates and merges with existing data
   - Separate sheets for orders, incidents, schedule

---

## All Bug Fixes Applied (from WEAKPOINT_ANALYSIS.md)

### Critical Fixes
1. **Order State Mutation** - `remainingMeters` Map tracks progress internally; source orders never mutated
2. **Weekend Checking** - `isWeekend()` from date-fns; scheduler skips Sat/Sun
3. **Weather Condition** - Properly passed through `config.weather_condition` to every `DaySchedule`
4. **Immutable Orders** - `generateSchedule()` always returns fresh `ProductionSchedule`; never modifies `orders[]`
5. **Incident Blocked Reasons** - `isBlockedByIncidents()` always called; blocking reasons populated on every schedule run

### Order Form Fixes
6. **Real-time WhatsApp Validation** - Auto-normalizes 08... to +62...; validates format
7. **Automatic Ink Thickness** - Calculated from color darkness if user leaves as "normal"
8. **Color Count Sync** - `num_colors` always equals `colors.length`
9. **Deadline Validation** - Cannot be in the past; min date is today
10. **Meters Range** - Min 100, max 10000, step 100

### Type Safety
11. **TypeScript Throughout** - All `any` types eliminated
12. **OrderStatus Union Type** - `'pending' | 'in_progress' | 'completed' | ...`
13. **Type-safe Store** - All actions typed; `Omit<>` for partial updates

### Scheduler Logic Fixes
14. **Priority Calculation** - All 10 factors from Python translated correctly
15. **Capacity Tracking** - Per-day regular + overtime tracked separately
16. **Kompor Logic** - Only used when urgent + non-normal weather + weather-sensitive
17. **Overtime Logic** - Only when allowed + not blocked + darkness below threshold

### UI/UX Fixes
18. **No Race Conditions** - Each order gets unique random ID
19. **Flash-free Updates** - Zustand batching prevents intermediate states
20. **Fixed Color Picker** - Custom HSV canvas with proper event handling

---

## Environment Variables (Optional)

Create `.env` file for API keys:

```env
# .env
VITE_OPENWEATHER_API_KEY=your_key_here
```

Then use in code: `import.meta.env.VITE_OPENWEATHER_API_KEY`

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `npm install` fails | Delete `node_modules` and `package-lock.json`, then retry |
| Port 5173 in use | `npm run dev -- --port 3000` |
| TypeScript errors | Check `tsconfig.json` has `"skipLibCheck": true` |
| CSS not loading | Ensure `index.css` has `@tailwind` directives at top |
| Data lost on refresh | Check browser localStorage is not disabled |
| Build too large | Run `npm run build` with `manualChunks` in vite.config |

---

## npm Scripts Reference

```bash
npm run dev       # Start dev server (Vite HMR)
npm run build     # Production build to dist/
npm run preview   # Preview production build locally
npm run lint      # Run ESLint
```

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 18 + TypeScript |
| Build Tool | Vite 7 |
| Styling | Tailwind CSS 3.4 + shadcn/ui |
| State | Zustand (persist middleware) |
| Dates | date-fns |
| Excel | xlsx |
| Icons | lucide-react |
| Animations | framer-motion |
| Font | Inter (Google Fonts) |