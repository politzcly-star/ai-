# Linux AppImage Packaging

This document describes the Linux AppImage packaging support for the taolong desktop application.

## Overview

The taolong project uses electron-builder to create portable Linux AppImage packages. AppImage is a universal Linux package format that runs on most mainstream Linux distributions without requiring installation or root privileges.

## Building the AppImage

### Prerequisites

- Node.js 24+ with pnpm 10.33.2+
- Linux with glibc 2.28+ (or Docker for containerized builds)
- For native builds: `fuse2` and `appimagetool` packages
- For containerized builds: Docker installed and running

### Build Commands

```bash
# Build all Linux targets (default)
pnpm tools-pack linux build

# Build only AppImage
pnpm tools-pack linux build --to appimage

# Build unpacked directory (for debugging)
pnpm tools-pack linux build --to dir

# Containerized build (recommended for compatibility)
pnpm tools-pack linux build --containerized

# With custom version
pnpm tools-pack linux build --app-version 0.6.0
```

### Build Output

After a successful build, the AppImage will be located at:
```
.tmp/tools-pack/out/linux/namespaces/<namespace>/builder/
```

## Installing and Running

### Option 1: Install to User Space

```bash
# Install (copies AppImage to ~/.local/bin and creates .desktop entry)
pnpm tools-pack linux install

# Run
Open\ Design.<namespace>.AppImage
```

### Option 2: Portable Mode

Run the AppImage directly without installation:
```bash
chmod +x Open\ Design.*.AppImage
./Open\ Design.*.AppImage
```

## Lifecycle Commands

```bash
# Start the app
pnpm tools-pack linux start

# Stop the app
pnpm tools-pack linux stop

# View logs
pnpm tools-pack linux logs
pnpm tools-pack linux logs --json

# Uninstall
pnpm tools-pack linux uninstall

# Clean up build artifacts
pnpm tools-pack linux cleanup
```

## Headless Mode

For server/CI environments without a display:
```bash
# Install headless launcher
pnpm tools-pack linux install --headless

# Start headless
pnpm tools-pack linux start --headless

# Stop headless
pnpm tools-pack linux stop --headless
```

## Containerized Builds

Containerized builds use the `electronuserland/builder:base` Docker image to ensure compatibility across different Linux distributions.

### Benefits
- Glibc compatibility (works on older distros)
- Consistent build environment
- No FUSE requirements on host

### Usage
```bash
# Build in container
pnpm tools-pack linux build --containerized

# Install the resulting AppImage
pnpm tools-pack linux install
```

## Technical Details

### AppImage Configuration

The electron-builder configuration in `tools/pack/src/linux.ts` includes:
- **appId**: `io.taolong.desktop`
- **Target**: AppImage
- **Compression**: maximum
- **Icon**: 512x512 PNG
- **Category**: Development

### Runtime Paths

When running as an AppImage:
- **OD_DATA_DIR**: Points to `~/.taolong` by default
- **Resources**: Bundled inside the AppImage squashfs
- **User Data**: Written to `~/.taolong/namespaces/<namespace>`

### Process Detection

The AppImage supports two launch modes:
1. **FUSE-mounted**: `/tmp/.mount_<hex>/AppRun`
2. **Extracted**: `--appimage-extract-and-run` (default, faster startup)

## Troubleshooting

### "AppImage not working on older distributions"
Use containerized builds:
```bash
pnpm tools-pack linux build --containerized
```

### "FUSE not available"
AppImage uses `--appimage-extract-and-run` by default, which doesn't require FUSE.

### "Permission denied"
Make the AppImage executable:
```bash
chmod +x Open\ Design.*.AppImage
```

### "AppImage cannot be run as root"
AppImage requires running as a normal user. Create a non-root user and run from there.

## System Requirements

- Linux (glibc 2.28+ recommended)
- Desktop environment (GNOME, KDE, XFCE, etc.)
- 2GB RAM minimum
- 500MB disk space
