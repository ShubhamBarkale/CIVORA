# Graph Report - CIVORA  (2026-12-12)

## Corpus Check
- 67 files · ~22,104 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .example 2, .css 1)

## Summary
- 467 nodes · 760 edges · 41 communities (20 shown, 21 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `473617bc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- AppRouter.jsx
- authentication/tests.py
- package.json
- CIVORA — Project Structure
- settings.py
- authentication/views.py
- BinsMapPage.jsx
- BinDetailPage.jsx
- BinSerializer
- Bin
- _create_bin
- BinStatusFilterTest
- _auth
- BinCRUDTest
- ReadingTest
- IsDemoTest
- BinListSerializer
- Ponytail Help
- bins/urls.py
- FillLevelReading
- BinGeoSerializer
- ReadingViewSet
- ponytail-audit/SKILL.md
- Ponytail Gain
- ponytail-review/SKILL.md
- Ponytail
- FillLevelReadingSerializer
- _annotated_bins_qs
- Ponytail, lazy senior dev mode
- ponytail-debt/SKILL.md
- Command
- 0002_bin_is_demo.py

## God Nodes (most connected - your core abstractions)
1. `_create_bin()` - 28 edges
2. `Bin` - 20 edges
3. `FillLevelReading` - 17 edges
4. `BinSerializer` - 17 edges
5. `GeoAndWardTest` - 17 edges
6. `IsDemoTest` - 15 edges
7. `BinFormPage()` - 15 edges
8. `AppRouter()` - 14 edges
9. `BinCRUDTest` - 13 edges
10. `BinStatusFilterTest` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Command` --uses--> `Bin`  [INFERRED]
  backend/apps/bins/management/commands/clear_demo.py → backend/apps/bins/models.py
- `Command` --uses--> `Bin`  [INFERRED]
  backend/apps/bins/management/commands/load_nashik_demo.py → backend/apps/bins/models.py
- `Command` --uses--> `FillLevelReading`  [INFERRED]
  backend/apps/bins/management/commands/load_nashik_demo.py → backend/apps/bins/models.py
- `BinGeoSerializer` --uses--> `Bin`  [INFERRED]
  backend/apps/bins/serializers.py → backend/apps/bins/models.py
- `BinListSerializer` --uses--> `Bin`  [INFERRED]
  backend/apps/bins/serializers.py → backend/apps/bins/models.py

## Import Cycles
- None detected.

## Communities (41 total, 21 thin omitted)

### Community 0 - "AppRouter.jsx"
Cohesion: 0.13
Nodes (21): App(), ProtectedRoute(), StatusBadge(), AuthContext, AuthProvider(), storage, useAuth(), DashboardLayout() (+13 more)

### Community 1 - "authentication/tests.py"
Cohesion: 0.07
Nodes (7): HealthCheckRegressionTest, LoginTest, LogoutAndBlacklistTest, _make_regular(), _make_staff(), MeEndpointTest, TokenRefreshTest

### Community 2 - "package.json"
Cohesion: 0.09
Nodes (29): dependencies, axios@^1.9.0, leaflet@^1.9.4, lucide-react@^0.511.0, react@^19.1.0, react-dom@^19.1.0, react-leaflet@^5.0.0, react-router-dom@^7.6.2 (+21 more)

### Community 3 - "CIVORA — Project Structure"
Cohesion: 0.07
Nodes (28): `.agents/`, `backend/`, CIVORA — Project Structure, Design tokens, `docs/`, `frontend/`, `graphify-out/`, Key conventions (+20 more)

### Community 4 - "settings.py"
Cohesion: 0.07
Nodes (3): AuthenticationConfig, BinsConfig, CoreConfig

### Community 5 - "authentication/views.py"
Cohesion: 0.11
Nodes (5): LoginSerializer, login(), logout(), me(), health_check()

### Community 6 - "BinsMapPage.jsx"
Cohesion: 0.14
Nodes (17): BinStatusBadge(), STYLES, FillLevelBar(), MapMarkerPopup(), Pagination(), BIN_TYPES, BinsListPage(), STATUS_OPTIONS (+9 more)

### Community 7 - "BinDetailPage.jsx"
Cohesion: 0.15
Nodes (17): BinDetailPage(), fetchBin(), handleDeactivate(), Detail(), BIN_TYPES, BinFormPage(), applyServerErrors(), handleSubmit() (+9 more)

### Community 8 - "BinSerializer"
Cohesion: 0.12
Nodes (3): BinSerializer, Meta, _compute_status()

### Community 9 - "Bin"
Cohesion: 0.20
Nodes (3): Migration, Bin, Meta

### Community 12 - "_auth"
Cohesion: 0.24
Nodes (3): _auth(), _make_regular(), _make_staff()

### Community 17 - "BinListSerializer"
Cohesion: 0.20
Nodes (3): BinListSerializer, Meta, BinViewSet

### Community 18 - "Ponytail Help"
Cohesion: 0.22
Nodes (8): Band (Claude Code), Configure Default Mode, Deactivate, Levels, More, Ponytail Help, Skills, Update

### Community 21 - "FillLevelReading"
Cohesion: 0.25
Nodes (3): Command, FillLevelReading, Meta

### Community 24 - "ponytail-audit/SKILL.md"
Cohesion: 0.40
Nodes (4): 1. Map first, 2. Look for, 3. Check before you report, 4. Output

### Community 25 - "Ponytail Gain"
Cohesion: 0.40
Nodes (4): Boundaries, Honesty boundary, Ponytail Gain, Scoreboard

### Community 26 - "ponytail-review/SKILL.md"
Cohesion: 0.40
Nodes (4): 1. Understand first, 2. Look for, 3. Check before you report, 4. Output

### Community 27 - "Ponytail"
Cohesion: 0.40
Nodes (4): Before you write, Levels, Ponytail, The smallest complete change

### Community 30 - "Ponytail, lazy senior dev mode"
Cohesion: 0.50
Nodes (3): Before you write, Ponytail, lazy senior dev mode, The smallest complete change

### Community 31 - "ponytail-debt/SKILL.md"
Cohesion: 0.50
Nodes (3): Boundaries, Output, Scan

## Knowledge Gaps
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Bin` connect `Bin` to `Command`, `BinSerializer`, `_create_bin`, `IsDemoTest`, `bins/views.py`, `BinListSerializer`, `bins/urls.py`, `bins/tests.py`, `FillLevelReading`, `BinGeoSerializer`, `ReadingViewSet`, `_annotated_bins_qs`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `Bin` (e.g. with `Command` and `Command`) actually correct?**
  _`Bin` has 11 INFERRED edges - model-reasoned connections that need verification._
- **Should `AppRouter.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1251778093883357 - nodes in this community are weakly interconnected._
- **Why does `BinSerializer` connect `BinSerializer` to `bins/views.py`, `Bin`, `FillLevelReadingSerializer`, `BinListSerializer`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Are the 8 inferred relationships involving `FillLevelReading` (e.g. with `Command` and `Command`) actually correct?**
  _`FillLevelReading` has 8 INFERRED edges - model-reasoned connections that need verification._
- **Should `authentication/tests.py` be split into smaller, more focused modules?**
  _Cohesion score 0.07226890756302522 - nodes in this community are weakly interconnected._
- **Why does `_create_bin()` connect `_create_bin` to `Bin`, `BinStatusFilterTest`, `_auth`, `BinCRUDTest`, `IsDemoTest`, `bins/tests.py`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._