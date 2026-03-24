"use client"

import type React from "react"

import { Button } from "@/components/ui/button"
import { Database, Code, Plus, Download, Upload, ChevronDown, Share2 } from "lucide-react"
import { useRef } from "react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface ToolbarProps {
  onAddTable: () => void
  onToggleCode: () => void
  showCode: boolean
  onExport: () => void
  onExportSVG: () => void
  onExportPDF: () => void
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void
  onShare: () => void
  isSharing: boolean
}

export function Toolbar({
  onAddTable,
  onToggleCode,
  showCode,
  onExport,
  onExportSVG,
  onExportPDF,
  onImport,
  onShare,
  isSharing,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-primary" />
          <h1 className="text-lg font-semibold">DB Modeler</h1>
        </div>
        <div className="h-6 w-px bg-border" />
        <Button variant="default" size="sm" onClick={onAddTable}>
          <Plus className="w-4 h-4 mr-1.5" />
          Add Table
        </Button>
        <p className="text-xs text-muted-foreground">
          모델링 데이터는 서버가 아닌 브라우저 로컬 스토리지에 저장을 합니다.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onShare} disabled={isSharing}>
          <Share2 className="w-4 h-4 mr-1.5" />
          {isSharing ? "Sharing..." : "Share"}
        </Button>
        <input ref={fileInputRef} type="file" accept=".json" onChange={onImport} style={{ display: "none" }} />
        <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
          <Upload className="w-4 h-4 mr-1.5" />
          Import
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <Download className="w-4 h-4 mr-1.5" />
              Export
              <ChevronDown className="w-3 h-3 ml-1.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onExportSVG}>To SVG</DropdownMenuItem>
            <DropdownMenuItem onClick={onExport}>To JSON backup</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant={showCode ? "secondary" : "ghost"} size="sm" onClick={onToggleCode}>
          <Code className="w-4 h-4 mr-1.5" />
          SQL
        </Button>
      </div>
    </header>
  )
}
