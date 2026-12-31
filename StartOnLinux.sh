#!/bin/bash
# Linux: bash StartOnLinux.sh (the Mac file does the work for both)
exec bash "$(dirname "$0")/StartOnMac.command"
