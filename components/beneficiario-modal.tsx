"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { AlertCircle, User, Award as IdCard, Mail, Phone, Percent, Calendar, Users, MapPin, Home } from "lucide-react"
import { formatRut, validateRut, parseRut } from "@/lib/rut-validator"
import {
  saveBeneficiario,
  saveModifiedApiBeneficiario,
  getTotalPercentageByPoliza,
  rutExistsInPoliza,
  type ApiBeneficiarioModification,
} from "@/lib/beneficiarios-storage"
import type { ApiBeneficiario } from "@/lib/api"
import type { FieldErrors } from "@/types" // Declare FieldErrors type

interface BeneficiarioModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  numeroPoliza: number
  onSuccess: () => void
  editMode?: boolean
  existingBeneficiario?: ApiBeneficiario
  apiBeneficiarios?: ApiBeneficiario[]
}

export function BeneficiarioModal({
  open,
  onOpenChange,
  numeroPoliza,
  onSuccess,
  editMode = false,
  existingBeneficiario,
  apiBeneficiarios = [],
}: BeneficiarioModalProps) {
  const [generalError, setGeneralError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [currentPercentage, setCurrentPercentage] = useState(0)
  const [formData, setFormData] = useState({
    tipoBeneficiario: "",
    rut: "",
    nombre: "",
    apellidoPaterno: "",
    apellidoMaterno: "",
    fechaNacimiento: "",
    parentesco: "",
    email: "",
    region: "",
    ciudad: "",
    comuna: "",
    direccion: "",
    casaDepto: "",
    celular: "",
    accion: "AGREGAR",
    porcentaje: "",
  })

  useEffect(() => {
    if (!open) {
      // Modal is closing, reset the form
      resetForm()
    } else if (open && !editMode) {
      // Modal is opening in add mode, reset the form
      resetForm()
    }
  }, [open, editMode])

  useEffect(() => {
    if (open && editMode && existingBeneficiario) {
      const rutFormatted = formatRut(`${existingBeneficiario.rut}${existingBeneficiario.dv}`)

      // Map parentesco string to number
      const parentescoMap: Record<string, string> = {
        Cónyuge: "1",
        "Hijo/a": "2",
        "Padre/Madre": "3",
        "Hermano/a": "4",
        Otro: "5",
      }

      setFormData({
        tipoBeneficiario: "PRINCIPAL", // Default, as API doesn't provide this
        rut: rutFormatted,
        nombre: existingBeneficiario.nombre,
        apellidoPaterno: existingBeneficiario.apellidoPaterno,
        apellidoMaterno: existingBeneficiario.apellidoMaterno,
        fechaNacimiento: existingBeneficiario.fechaNacimiento.split("T")[0],
        parentesco: parentescoMap[existingBeneficiario.parentesco] || "5",
        email: "",
        region: "",
        ciudad: "",
        comuna: "",
        direccion: "",
        casaDepto: "",
        celular: "",
        accion: "MODIFICAR",
        porcentaje: existingBeneficiario.porcentaje.toString(),
      })
    }
  }, [open, editMode, existingBeneficiario])

  useEffect(() => {
    if (open) {
      const excludeId = editMode && existingBeneficiario ? existingBeneficiario.id : undefined
      const total = getTotalPercentageByPoliza(numeroPoliza, apiBeneficiarios, excludeId)

      setCurrentPercentage(total)

      if (total === 0 && !editMode) {
        setFormData((prev) => ({ ...prev, porcentaje: "100" }))
      }

      if (total >= 100 && !editMode) {
        setGeneralError(
          `Esta póliza ya tiene el 100% distribuido entre sus beneficiarios. No puede agregar más beneficiarios.`,
        )
      } else {
        setGeneralError("")
      }
    }
  }, [open, numeroPoliza, editMode, existingBeneficiario, apiBeneficiarios])

  const handleRutChange = (value: string) => {
    const formatted = formatRut(value)
    setFormData((prev) => ({ ...prev, rut: formatted }))
    if (fieldErrors.rut) {
      setFieldErrors((prev) => ({ ...prev, rut: undefined }))
    }
  }

  const resetForm = () => {
    setFormData({
      tipoBeneficiario: "",
      rut: "",
      nombre: "",
      apellidoPaterno: "",
      apellidoMaterno: "",
      fechaNacimiento: "",
      parentesco: "",
      email: "",
      region: "",
      ciudad: "",
      comuna: "",
      direccion: "",
      casaDepto: "",
      celular: "",
      accion: "AGREGAR",
      porcentaje: "",
    })
    setGeneralError("")
    setFieldErrors({})
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setGeneralError("")
    setFieldErrors({})

    if (currentPercentage >= 100 && !editMode) {
      setGeneralError(`Esta póliza ya tiene el 100% distribuido. No puede agregar más beneficiarios.`)
      return
    }

    const errors: FieldErrors = {}

    if (!formData.tipoBeneficiario) {
      errors.tipoBeneficiario = "Debe seleccionar un tipo de beneficiario"
    }

    if (!validateRut(formData.rut)) {
      errors.rut = "RUT inválido. Formato: 12.345.678-9"
    } else {
      const parsed = parseRut(formData.rut)
      if (!parsed) {
        errors.rut = "Error al procesar el RUT"
      } else {
        const excludeId = editMode && existingBeneficiario ? existingBeneficiario.id : undefined
        if (rutExistsInPoliza(numeroPoliza, parsed.rut, excludeId, apiBeneficiarios)) {
          errors.rut = `Este RUT ya está registrado en esta póliza`
        }
      }
    }

    if (!formData.nombre.trim()) {
      errors.nombre = "El nombre es requerido"
    }

    if (!formData.apellidoPaterno.trim()) {
      errors.apellidoPaterno = "El apellido paterno es requerido"
    }

    if (!formData.fechaNacimiento) {
      errors.fechaNacimiento = "La fecha de nacimiento es requerida"
    } else {
      const selectedDate = new Date(formData.fechaNacimiento)
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      if (selectedDate > today) {
        errors.fechaNacimiento = "La fecha de nacimiento no puede ser futura"
      }
    }

    if (!formData.parentesco) {
      errors.parentesco = "Debe seleccionar un parentesco"
    }

    if (!formData.email.trim()) {
      errors.email = "El email es requerido"
    } else if (!formData.email.includes("@")) {
      errors.email = "Email inválido. Debe contener @"
    }

    if (!formData.celular.trim()) {
      errors.celular = "El celular es requerido"
    }

    if (!formData.porcentaje) {
      errors.porcentaje = "El porcentaje es requerido"
    } else {
      const percentage = Number.parseInt(formData.porcentaje)
      if (percentage <= 0 || percentage > 100) {
        errors.porcentaje = "El porcentaje debe estar entre 1 y 100"
      } else {
        const totalAfterAdd = currentPercentage + percentage
        if (totalAfterAdd > 100) {
          errors.porcentaje = `Excede el 100%. Máximo disponible: ${100 - currentPercentage}%`
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    const parsed = parseRut(formData.rut)
    if (!parsed) return

    if (editMode && existingBeneficiario) {
      // Save as modified API beneficiary
      const modifiedBeneficiario: ApiBeneficiarioModification = {
        id: existingBeneficiario.id,
        numeroPoliza,
        tipoBeneficiario: formData.tipoBeneficiario,
        rut: parsed.rut,
        dv: parsed.dv,
        nombre: formData.nombre.trim(),
        apellidoPaterno: formData.apellidoPaterno.trim(),
        apellidoMaterno: formData.apellidoMaterno.trim(),
        fechaNacimiento: formData.fechaNacimiento,
        parentesco: Number.parseInt(formData.parentesco),
        email: formData.email.trim(),
        region: Number.parseInt(formData.region) || 0,
        ciudad: Number.parseInt(formData.ciudad) || 0,
        comuna: Number.parseInt(formData.comuna) || 0,
        direccion: formData.direccion.trim(),
        casaDepto: formData.casaDepto.trim(),
        celular: formData.celular.trim(),
        porcentaje: Number.parseInt(formData.porcentaje),
      }

      saveModifiedApiBeneficiario(modifiedBeneficiario)
    } else {
      // Save as new beneficiary
      saveBeneficiario({
        id: `${Date.now()}-${Math.random()}`,
        numeroPoliza,
        tipoBeneficiario: formData.tipoBeneficiario,
        rut: parsed.rut,
        dv: parsed.dv,
        nombre: formData.nombre.trim(),
        apellidoPaterno: formData.apellidoPaterno.trim(),
        apellidoMaterno: formData.apellidoMaterno.trim(),
        fechaNacimiento: formData.fechaNacimiento,
        parentesco: Number.parseInt(formData.parentesco),
        email: formData.email.trim(),
        region: Number.parseInt(formData.region) || 0,
        ciudad: Number.parseInt(formData.ciudad) || 0,
        comuna: Number.parseInt(formData.comuna) || 0,
        direccion: formData.direccion.trim(),
        casaDepto: formData.casaDepto.trim(),
        celular: formData.celular.trim(),
        accion: formData.accion,
        porcentaje: Number.parseInt(formData.porcentaje),
      })
    }

    resetForm()
    onSuccess()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-[#91bfe3]" />
            {editMode ? "Editar Beneficiario" : "Agregar Beneficiario"}
          </DialogTitle>
          <DialogDescription>
            {editMode ? "Modifica los datos del beneficiario" : "Complete los datos del beneficiario"} para la póliza N°{" "}
            {numeroPoliza}
            <span className="block mt-2 font-medium text-foreground">
              Porcentaje actual: {currentPercentage}% | Disponible: {100 - currentPercentage}%
            </span>
          </DialogDescription>
        </DialogHeader>

        {generalError && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{generalError}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tipoBeneficiario" className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#91bfe3]" />
                Tipo de Beneficiario <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.tipoBeneficiario}
                onValueChange={(value) => {
                  setFormData((prev) => ({ ...prev, tipoBeneficiario: value }))
                  if (fieldErrors.tipoBeneficiario) {
                    setFieldErrors((prev) => ({ ...prev, tipoBeneficiario: undefined }))
                  }
                }}
                disabled={currentPercentage >= 100 && !editMode}
              >
                <SelectTrigger className={fieldErrors.tipoBeneficiario ? "border-destructive" : ""}>
                  <SelectValue placeholder="Seleccione tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PRINCIPAL">Principal</SelectItem>
                  <SelectItem value="SECUNDARIO">Secundario</SelectItem>
                </SelectContent>
              </Select>
              {fieldErrors.tipoBeneficiario && (
                <p className="text-sm text-destructive">{fieldErrors.tipoBeneficiario}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="rut" className="flex items-center gap-2">
                <IdCard className="h-4 w-4 text-[#91bfe3]" />
                RUT <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                  <IdCard className="h-4 w-4" />
                </div>
                <Input
                  id="rut"
                  placeholder="12.345.678-9"
                  value={formData.rut}
                  onChange={(e) => handleRutChange(e.target.value)}
                  maxLength={12}
                  disabled={(currentPercentage >= 100 && !editMode) || editMode}
                  className={`pl-10 ${fieldErrors.rut ? "border-destructive" : ""}`}
                />
              </div>
              {fieldErrors.rut && <p className="text-sm text-destructive">{fieldErrors.rut}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="nombre" className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#91bfe3]" />
                Nombre <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                  <User className="h-4 w-4" />
                </div>
                <Input
                  id="nombre"
                  value={formData.nombre}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, nombre: e.target.value }))
                    if (fieldErrors.nombre) {
                      setFieldErrors((prev) => ({ ...prev, nombre: undefined }))
                    }
                  }}
                  disabled={currentPercentage >= 100 && !editMode}
                  className={`pl-10 ${fieldErrors.nombre ? "border-destructive" : ""}`}
                />
              </div>
              {fieldErrors.nombre && <p className="text-sm text-destructive">{fieldErrors.nombre}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="apellidoPaterno" className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#91bfe3]" />
                Apellido Paterno <span className="text-destructive">*</span>
              </Label>
              <Input
                id="apellidoPaterno"
                value={formData.apellidoPaterno}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, apellidoPaterno: e.target.value }))
                  if (fieldErrors.apellidoPaterno) {
                    setFieldErrors((prev) => ({ ...prev, apellidoPaterno: undefined }))
                  }
                }}
                disabled={currentPercentage >= 100 && !editMode}
                className={fieldErrors.apellidoPaterno ? "border-destructive" : ""}
              />
              {fieldErrors.apellidoPaterno && <p className="text-sm text-destructive">{fieldErrors.apellidoPaterno}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="apellidoMaterno" className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#91bfe3]" />
                Apellido Materno
              </Label>
              <Input
                id="apellidoMaterno"
                value={formData.apellidoMaterno}
                onChange={(e) => setFormData((prev) => ({ ...prev, apellidoMaterno: e.target.value }))}
                disabled={currentPercentage >= 100 && !editMode}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fechaNacimiento" className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#91bfe3]" />
                Fecha de Nacimiento <span className="text-destructive">*</span>
              </Label>
              <Input
                id="fechaNacimiento"
                type="date"
                max={new Date().toISOString().split("T")[0]}
                value={formData.fechaNacimiento}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, fechaNacimiento: e.target.value }))
                  if (fieldErrors.fechaNacimiento) {
                    setFieldErrors((prev) => ({ ...prev, fechaNacimiento: undefined }))
                  }
                }}
                disabled={currentPercentage >= 100 && !editMode}
                className={fieldErrors.fechaNacimiento ? "border-destructive" : ""}
              />
              {fieldErrors.fechaNacimiento && <p className="text-sm text-destructive">{fieldErrors.fechaNacimiento}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="parentesco" className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#91bfe3]" />
                Parentesco <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.parentesco}
                onValueChange={(value) => {
                  setFormData((prev) => ({ ...prev, parentesco: value }))
                  if (fieldErrors.parentesco) {
                    setFieldErrors((prev) => ({ ...prev, parentesco: undefined }))
                  }
                }}
                disabled={currentPercentage >= 100 && !editMode}
              >
                <SelectTrigger className={fieldErrors.parentesco ? "border-destructive" : ""}>
                  <SelectValue placeholder="Seleccione parentesco" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Cónyuge</SelectItem>
                  <SelectItem value="2">Hijo/a</SelectItem>
                  <SelectItem value="3">Padre/Madre</SelectItem>
                  <SelectItem value="4">Hermano/a</SelectItem>
                  <SelectItem value="5">Otro</SelectItem>
                </SelectContent>
              </Select>
              {fieldErrors.parentesco && <p className="text-sm text-destructive">{fieldErrors.parentesco}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#91bfe3]" />
                Email <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                  <Mail className="h-4 w-4" />
                </div>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, email: e.target.value }))
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }))
                    }
                  }}
                  disabled={currentPercentage >= 100 && !editMode}
                  className={`pl-10 ${fieldErrors.email ? "border-destructive" : ""}`}
                />
              </div>
              {fieldErrors.email && <p className="text-sm text-destructive">{fieldErrors.email}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="celular" className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#91bfe3]" />
                Celular <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                  <Phone className="h-4 w-4" />
                </div>
                <Input
                  id="celular"
                  placeholder="+56912345678"
                  value={formData.celular}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, celular: e.target.value }))
                    if (fieldErrors.celular) {
                      setFieldErrors((prev) => ({ ...prev, celular: undefined }))
                    }
                  }}
                  disabled={currentPercentage >= 100 && !editMode}
                  className={`pl-10 ${fieldErrors.celular ? "border-destructive" : ""}`}
                />
              </div>
              {fieldErrors.celular && <p className="text-sm text-destructive">{fieldErrors.celular}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="porcentaje" className="flex items-center gap-2">
                <Percent className="h-4 w-4 text-[#91bfe3]" />
                Porcentaje (%) <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91bfe3]">
                  <Percent className="h-4 w-4" />
                </div>
                <Input
                  id="porcentaje"
                  type="number"
                  min="1"
                  max={100 - currentPercentage}
                  value={formData.porcentaje}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, porcentaje: e.target.value }))
                    if (fieldErrors.porcentaje) {
                      setFieldErrors((prev) => ({ ...prev, porcentaje: undefined }))
                    }
                  }}
                  disabled={currentPercentage >= 100 && !editMode}
                  placeholder={`Máximo: ${100 - currentPercentage}%`}
                  className={`pl-10 ${fieldErrors.porcentaje ? "border-destructive" : ""}`}
                />
              </div>
              {fieldErrors.porcentaje && <p className="text-sm text-destructive">{fieldErrors.porcentaje}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="region" className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#91bfe3]" />
                Región
              </Label>
              <Input
                id="region"
                type="number"
                value={formData.region}
                onChange={(e) => setFormData((prev) => ({ ...prev, region: e.target.value }))}
                disabled={currentPercentage >= 100 && !editMode}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ciudad" className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#91bfe3]" />
                Ciudad
              </Label>
              <Input
                id="ciudad"
                type="number"
                value={formData.ciudad}
                onChange={(e) => setFormData((prev) => ({ ...prev, ciudad: e.target.value }))}
                disabled={currentPercentage >= 100 && !editMode}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="comuna" className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#91bfe3]" />
                Comuna
              </Label>
              <Input
                id="comuna"
                type="number"
                value={formData.comuna}
                onChange={(e) => setFormData((prev) => ({ ...prev, comuna: e.target.value }))}
                disabled={currentPercentage >= 100 && !editMode}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="direccion" className="flex items-center gap-2">
                <Home className="h-4 w-4 text-[#91bfe3]" />
                Dirección
              </Label>
              <Input
                id="direccion"
                value={formData.direccion}
                onChange={(e) => setFormData((prev) => ({ ...prev, direccion: e.target.value }))}
                disabled={currentPercentage >= 100 && !editMode}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="casaDepto" className="flex items-center gap-2">
                <Home className="h-4 w-4 text-[#91bfe3]" />
                Casa/Depto
              </Label>
              <Input
                id="casaDepto"
                value={formData.casaDepto}
                onChange={(e) => setFormData((prev) => ({ ...prev, casaDepto: e.target.value }))}
                disabled={currentPercentage >= 100 && !editMode}
              />
            </div>
          </div>

          <div className="flex gap-4">
            <Button
              type="submit"
              className="bg-[#91bfe3] hover:bg-[#73a3c9]"
              disabled={currentPercentage >= 100 && !editMode}
            >
              {editMode ? "Guardar Cambios" : "Guardar Beneficiario"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetForm()
                onOpenChange(false)
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
