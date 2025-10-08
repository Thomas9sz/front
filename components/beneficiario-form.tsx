"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle } from "lucide-react"
import { formatRut, validateRut, parseRut } from "@/lib/rut-validator"
import { saveBeneficiario } from "@/lib/beneficiarios-storage"

interface BeneficiarioFormProps {
  numeroPoliza: number
  onSuccess: () => void
  onCancel: () => void
}

export function BeneficiarioForm({ numeroPoliza, onSuccess, onCancel }: BeneficiarioFormProps) {
  const [error, setError] = useState("")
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

  const handleRutChange = (value: string) => {
    const formatted = formatRut(value)
    setFormData((prev) => ({ ...prev, rut: formatted }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Validations
    if (!validateRut(formData.rut)) {
      setError("RUT inválido")
      return
    }

    if (!formData.nombre.trim() || !formData.apellidoPaterno.trim()) {
      setError("Nombre y apellido paterno son requeridos")
      return
    }

    if (!formData.email.includes("@")) {
      setError("Email inválido")
      return
    }

    if (
      !formData.porcentaje ||
      Number.parseInt(formData.porcentaje) <= 0 ||
      Number.parseInt(formData.porcentaje) > 100
    ) {
      setError("Porcentaje debe estar entre 1 y 100")
      return
    }

    const parsed = parseRut(formData.rut)
    if (!parsed) {
      setError("Error al procesar el RUT")
      return
    }

    // Save to localStorage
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
      region: Number.parseInt(formData.region),
      ciudad: Number.parseInt(formData.ciudad),
      comuna: Number.parseInt(formData.comuna),
      direccion: formData.direccion.trim(),
      casaDepto: formData.casaDepto.trim(),
      celular: formData.celular.trim(),
      accion: formData.accion,
      porcentaje: Number.parseInt(formData.porcentaje),
    })

    onSuccess()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nuevo Beneficiario</CardTitle>
        <CardDescription>Complete los datos del beneficiario</CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tipoBeneficiario">
                Tipo de Beneficiario <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.tipoBeneficiario}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, tipoBeneficiario: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PRINCIPAL">Principal</SelectItem>
                  <SelectItem value="SECUNDARIO">Secundario</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rut">
                RUT <span className="text-destructive">*</span>
              </Label>
              <Input
                id="rut"
                placeholder="12.345.678-9"
                value={formData.rut}
                onChange={(e) => handleRutChange(e.target.value)}
                maxLength={12}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nombre">
                Nombre <span className="text-destructive">*</span>
              </Label>
              <Input
                id="nombre"
                value={formData.nombre}
                onChange={(e) => setFormData((prev) => ({ ...prev, nombre: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apellidoPaterno">
                Apellido Paterno <span className="text-destructive">*</span>
              </Label>
              <Input
                id="apellidoPaterno"
                value={formData.apellidoPaterno}
                onChange={(e) => setFormData((prev) => ({ ...prev, apellidoPaterno: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apellidoMaterno">Apellido Materno</Label>
              <Input
                id="apellidoMaterno"
                value={formData.apellidoMaterno}
                onChange={(e) => setFormData((prev) => ({ ...prev, apellidoMaterno: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fechaNacimiento">
                Fecha de Nacimiento <span className="text-destructive">*</span>
              </Label>
              <Input
                id="fechaNacimiento"
                type="date"
                value={formData.fechaNacimiento}
                onChange={(e) => setFormData((prev) => ({ ...prev, fechaNacimiento: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="parentesco">
                Parentesco <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.parentesco}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, parentesco: value }))}
              >
                <SelectTrigger>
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">
                Email <span className="text-destructive">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="celular">
                Celular <span className="text-destructive">*</span>
              </Label>
              <Input
                id="celular"
                placeholder="+56912345678"
                value={formData.celular}
                onChange={(e) => setFormData((prev) => ({ ...prev, celular: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="porcentaje">
                Porcentaje (%) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="porcentaje"
                type="number"
                min="1"
                max="100"
                value={formData.porcentaje}
                onChange={(e) => setFormData((prev) => ({ ...prev, porcentaje: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="region">Región</Label>
              <Input
                id="region"
                type="number"
                value={formData.region}
                onChange={(e) => setFormData((prev) => ({ ...prev, region: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ciudad">Ciudad</Label>
              <Input
                id="ciudad"
                type="number"
                value={formData.ciudad}
                onChange={(e) => setFormData((prev) => ({ ...prev, ciudad: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="comuna">Comuna</Label>
              <Input
                id="comuna"
                type="number"
                value={formData.comuna}
                onChange={(e) => setFormData((prev) => ({ ...prev, comuna: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="direccion">Dirección</Label>
              <Input
                id="direccion"
                value={formData.direccion}
                onChange={(e) => setFormData((prev) => ({ ...prev, direccion: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="casaDepto">Casa/Depto</Label>
              <Input
                id="casaDepto"
                value={formData.casaDepto}
                onChange={(e) => setFormData((prev) => ({ ...prev, casaDepto: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex gap-4">
            <Button type="submit" className="bg-[var(--color-z-blue)] hover:bg-[var(--color-dark-blue)]">
              Guardar Beneficiario
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
