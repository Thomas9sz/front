"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Copy, X, CheckCircle, UserPlus, Trash2, Edit } from "lucide-react"

interface ReplicateActionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  onCancel: () => void
  polizaNumber: number
  targetPolizasCount: number
  actionsCount: {
    added: number
    modified: number
    deleted: number
  }
}

export function ReplicateActionsDialog({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
  polizaNumber,
  targetPolizasCount,
  actionsCount,
}: ReplicateActionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[var(--color-z-blue)]">
            <Copy className="h-5 w-5" />
            Replicar Acciones
          </DialogTitle>
          <DialogDescription className="text-base pt-2">
            Has completado el 100% de beneficiarios en la póliza <strong>N° {polizaNumber}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="rounded-lg border-2 border-[var(--color-z-blue)]/20 bg-[var(--color-light-blue)]/10 p-4">
            <p className="text-sm font-medium text-[var(--color-z-blue)] mb-3">
              ¿Deseas aplicar las mismas acciones a las {targetPolizasCount} pólizas restantes?
            </p>

            <div className="space-y-2">
              {actionsCount.added > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <UserPlus className="h-4 w-4 text-green-600" />
                  <span className="text-muted-foreground">Beneficiarios agregados:</span>
                  <Badge variant="default" className="bg-green-600">
                    {actionsCount.added}
                  </Badge>
                </div>
              )}

              {actionsCount.modified > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <Edit className="h-4 w-4 text-amber-600" />
                  <span className="text-muted-foreground">Beneficiarios modificados:</span>
                  <Badge variant="default" className="bg-amber-600">
                    {actionsCount.modified}
                  </Badge>
                </div>
              )}

              {actionsCount.deleted > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <Trash2 className="h-4 w-4 text-red-600" />
                  <span className="text-muted-foreground">Beneficiarios eliminados:</span>
                  <Badge variant="default" className="bg-red-600">
                    {actionsCount.deleted}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-amber-500/50 bg-amber-50/50 p-3">
            <p className="text-xs text-amber-800">
              <strong>Nota:</strong> Las acciones se aplicarán a beneficiarios con el mismo RUT en las demás pólizas. Si
              desactivas esta opción, los cambios en las otras pólizas se revertirán.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={onCancel}
            className="gap-2 border-2 border-gray-300 hover:bg-gray-50 bg-transparent"
          >
            <X className="h-4 w-4" />
            No Replicar
          </Button>
          <Button onClick={onConfirm} className="gap-2 bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]">
            <CheckCircle className="h-4 w-4" />
            Sí, Replicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
