"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { ProtectedRoute } from "@/components/protected-route"
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  AlertCircle,
  FileText,
  Users,
  Edit,
  Trash2,
  UserPlus,
  Mail,
  Phone,
  MapPin,
  Calendar,
} from "lucide-react"
import { getAllBeneficiariosStorage, clearBeneficiarios } from "@/lib/beneficiarios-storage"
import { apiClient } from "@/lib/api"
import { formatRut } from "@/lib/rut-validator"
import { useAuthStore } from "@/lib/stores/auth-store"
import { usePolizasCacheStore } from "@/lib/stores/polizas-cache-store"

export default function ResumenPage() {
  const router = useRouter()
  const { asegurado, solicitudGuid, hasHydrated } = useAuthStore()
  const { polizas: cachedPolizas } = usePolizasCacheStore()
  const [addedBeneficiarios, setAddedBeneficiarios] = useState<any[]>([])
  const [modifiedBeneficiarios, setModifiedBeneficiarios] = useState<any[]>([])
  const [deletedBeneficiarios, setDeletedBeneficiarios] = useState<any[]>([])
  const [polizasWithChanges, setPolizasWithChanges] = useState<number[]>([])
  const [polizasData, setPolizasData] = useState<any[]>([])
  const [validation, setValidation] = useState<{
    isValid: boolean
    invalidPolizas: Array<{ numero: number; total: number; faltante: number }>
  }>({ isValid: true, invalidPolizas: [] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>("")
  const [success, setSuccess] = useState(false)
  const [otp, setOtp] = useState("")

  useEffect(() => {
    if (!hasHydrated) {
      console.log("[v0] Waiting for auth store to hydrate...")
      return
    }

    const storage = getAllBeneficiariosStorage()

    if (storage.added.length === 0 && storage.modified.length === 0 && storage.deleted.length === 0) {
      router.push("/polizas")
      return
    }

    setAddedBeneficiarios(storage.added)
    setModifiedBeneficiarios(storage.modified)
    setDeletedBeneficiarios(storage.deleted)

    const polizas = new Set<number>()
    storage.added.forEach((b: any) => polizas.add(b.numeroPoliza))
    storage.modified.forEach((b: any) => polizas.add(b.numeroPoliza))
    storage.deleted.forEach((b: any) => polizas.add(b.numeroPoliza))
    const polizasArray = Array.from(polizas)
    setPolizasWithChanges(polizasArray)

    if (cachedPolizas.length > 0) {
      console.log("[v0] Using cached polizas data for summary")
      setPolizasData(cachedPolizas)
      validatePercentages(cachedPolizas, storage, polizasArray)
    } else {
      console.log("[v0] Cache empty, fetching from API")
      if (!asegurado || !solicitudGuid) {
        console.error("[v0] Missing authentication data after hydration")
        return
      }
      const fetchPolizas = async () => {
        const response = await apiClient.getPolizas(asegurado.rut)
        if (response.success && response.data) {
          setPolizasData(response.data)
          validatePercentages(response.data, storage, polizasArray)
        }
      }
      fetchPolizas()
    }
  }, [router, asegurado, solicitudGuid, cachedPolizas, hasHydrated])

  const validatePercentages = (polizas: any[], storage: any, polizasList: number[]) => {
    const invalidPolizas: Array<{ numero: number; total: number; faltante: number }> = []

    console.log("[v0] Validating percentages for polizas:", polizasList)
    console.log("[v0] Storage data:", storage)

    polizasList.forEach((numeroPoliza) => {
      const poliza = polizas.find((p) => p.numeroPoliza === numeroPoliza)
      if (!poliza) {
        console.log("[v0] Policy not found:", numeroPoliza)
        return
      }

      const total = getTotalPercentageByPoliza(numeroPoliza, poliza.beneficiarios, storage)

      console.log("[v0] Policy", numeroPoliza, "total percentage:", total)

      // Only flag as invalid if percentage is between 1-99%
      if (total !== 100 && total !== 0) {
        invalidPolizas.push({
          numero: numeroPoliza,
          total,
          faltante: 100 - total,
        })
      }
    })

    console.log("[v0] Validation result:", {
      isValid: invalidPolizas.length === 0,
      invalidPolizas,
    })

    setValidation({
      isValid: invalidPolizas.length === 0,
      invalidPolizas,
    })
  }

  const getTotalBeneficiarios = (): number => {
    return addedBeneficiarios.length + modifiedBeneficiarios.length
  }

  const getTotalActions = (): number => {
    return addedBeneficiarios.length + modifiedBeneficiarios.length + deletedBeneficiarios.length
  }

  const getParentescoLabel = (parentesco: number) => {
    const labels: Record<number, string> = {
      1: "Cónyuge",
      2: "Hijo/a",
      3: "Padre/Madre",
      4: "Hermano/a",
      5: "Otro",
    }
    return labels[parentesco] || "N/A"
  }

  const getTotalPercentageByPoliza = (numeroPoliza: number, beneficiarios: any[], storage?: any) => {
    console.log("[v0] === Calculating percentage for policy", numeroPoliza, "===")
    console.log("[v0] API beneficiarios for this policy:", beneficiarios)

    const addedList = storage ? storage.added : addedBeneficiarios
    const modifiedList = storage ? storage.modified : modifiedBeneficiarios
    const deletedList = storage ? storage.deleted : deletedBeneficiarios

    console.log("[v0] Added beneficiarios (all):", addedList)
    console.log("[v0] Modified beneficiarios (all):", modifiedList)
    console.log("[v0] Deleted beneficiarios (all):", deletedList)

    // Get API beneficiaries that haven't been deleted or modified
    const deletedRuts = deletedList.filter((b: any) => b.numeroPoliza === numeroPoliza).map((b: any) => b.rut)
    console.log("[v0] Deleted RUTs for this policy:", deletedRuts)

    const modifiedRuts = modifiedList.filter((b: any) => b.numeroPoliza === numeroPoliza).map((b: any) => b.rut)
    console.log("[v0] Modified RUTs for this policy:", modifiedRuts)

    // API beneficiaries that are still active (not deleted or modified)
    const activeBeneficiarios = beneficiarios.filter(
      (b) => !deletedRuts.includes(b.rut) && !modifiedRuts.includes(b.rut),
    )
    console.log("[v0] Active API beneficiarios (not deleted/modified):", activeBeneficiarios)

    // Get modified and added beneficiarios for this policy
    const storedBeneficiarios = [...addedList, ...modifiedList].filter((b: any) => b.numeroPoliza === numeroPoliza)
    console.log("[v0] Stored beneficiarios (added + modified) for this policy:", storedBeneficiarios)

    // Sum percentages from active API beneficiaries + stored beneficiaries
    const apiTotal = activeBeneficiarios.reduce((total, b) => total + (b.porcentaje || 0), 0)
    const storedTotal = storedBeneficiarios.reduce((total: number, b: any) => total + (b.porcentaje || 0), 0)
    const finalTotal = apiTotal + storedTotal

    console.log("[v0] Calculation breakdown:", {
      apiBeneficiarios: activeBeneficiarios.length,
      apiTotal,
      storedBeneficiarios: storedBeneficiarios.length,
      storedTotal,
      finalTotal,
    })
    console.log("[v0] === End calculation ===")

    return finalTotal
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!validation.isValid) {
      setError("No puedes finalizar la solicitud. Algunas pólizas no tienen el 100% de cobertura.")
      return
    }

    if (!otp.trim()) {
      setError("Código de verificación requerido")
      return
    }

    if (!asegurado || !solicitudGuid) {
      setError("Sesión inválida. Por favor, inicia sesión nuevamente.")
      return
    }

    setLoading(true)

    const beneficiariosData = {
      solicitudGuid: solicitudGuid,
      Polizas: polizasWithChanges.map((numeroPoliza) => {
        const added = addedBeneficiarios.filter((b) => b.numeroPoliza === numeroPoliza)
        const modified = modifiedBeneficiarios.filter((b) => b.numeroPoliza === numeroPoliza)
        const deleted = deletedBeneficiarios.filter((b) => b.numeroPoliza === numeroPoliza)

        // Get API beneficiaries for this policy
        const poliza = polizasData.find((p) => p.numeroPoliza === numeroPoliza)
        const apiBeneficiarios = poliza?.beneficiarios || []

        // Get RUTs of modified and deleted beneficiaries
        const modifiedRuts = modified.map((b) => b.rut)
        const deletedRuts = deleted.map((b) => b.rut)

        const activeApiBeneficiarios = apiBeneficiarios
          .filter((b: any) => !deletedRuts.includes(b.rut) && !modifiedRuts.includes(b.rut))
          .map((b: any) => ({
            tipoBeneficiario: b.tipoBeneficiario || "PRIMARIO",
            rut: b.rut,
            dv: b.dv,
            nombre: b.nombre,
            apellidoPaterno: b.apellidoPaterno,
            apellidoMaterno: b.apellidoMaterno,
            fechaNacimiento: b.fechaNacimiento,
            parentesco: Number.parseInt(b.parentesco) || 0,
            email: b.email || "",
            region: b.region || 0,
            ciudad: b.ciudad || 0,
            comuna: b.comuna || 0,
            direccion: b.direccion || "",
            casaDepto: b.casaDepto || "",
            celular: b.celular || "",
            accion: "EXISTENTE",
            estadoId: b.estadoId || 0,
            porcentaje: b.porcentaje,
            nombreCompleto: `${b.nombre} ${b.apellidoPaterno} ${b.apellidoMaterno}`.trim(),
            rutFormateado: `${b.rut}-${b.dv}`,
            descripcionEstado: b.descripcionEstado || "",
          }))

        // Combine all beneficiaries: API (active) + modified + added
        const allBeneficiarios = [
          ...activeApiBeneficiarios,
          ...modified.map((b) => ({
            tipoBeneficiario: b.tipoBeneficiario,
            rut: b.rut,
            dv: b.dv,
            nombre: b.nombre,
            apellidoPaterno: b.apellidoPaterno,
            apellidoMaterno: b.apellidoMaterno,
            fechaNacimiento: b.fechaNacimiento,
            parentesco: b.parentesco,
            email: b.email,
            region: b.region,
            ciudad: b.ciudad,
            comuna: b.comuna,
            direccion: b.direccion,
            casaDepto: b.casaDepto,
            celular: b.celular,
            accion: "MODIFICAR",
            estadoId: 0,
            porcentaje: b.porcentaje,
            nombreCompleto: `${b.nombre} ${b.apellidoPaterno} ${b.apellidoMaterno}`.trim(),
            rutFormateado: `${b.rut}-${b.dv}`,
            descripcionEstado: "",
          })),
          ...added.map((b) => ({
            tipoBeneficiario: b.tipoBeneficiario,
            rut: b.rut,
            dv: b.dv,
            nombre: b.nombre,
            apellidoPaterno: b.apellidoPaterno,
            apellidoMaterno: b.apellidoMaterno,
            fechaNacimiento: b.fechaNacimiento,
            parentesco: b.parentesco,
            email: b.email,
            region: b.region,
            ciudad: b.ciudad,
            comuna: b.comuna,
            direccion: b.direccion,
            casaDepto: b.casaDepto,
            celular: b.celular,
            accion: "AGREGAR",
            estadoId: 0,
            porcentaje: b.porcentaje,
            nombreCompleto: `${b.nombre} ${b.apellidoPaterno} ${b.apellidoMaterno}`.trim(),
            rutFormateado: `${b.rut}-${b.dv}`,
            descripcionEstado: "",
          })),
        ]

        const beneficiariosEliminados = deleted.map((b) => {
          // Try to get complete data from API if available
          const apiData = apiBeneficiarios.find((api: { rut: any }) => api.rut === b.rut)

          return {
            tipoBeneficiario: b.tipoBeneficiario || apiData?.tipoBeneficiario || "PRIMARIO",
            rut: b.rut,
            dv: b.dv || apiData?.dv || "",
            nombre: b.nombre || apiData?.nombre || "",
            apellidoPaterno: b.apellidoPaterno || apiData?.apellidoPaterno || "",
            apellidoMaterno: b.apellidoMaterno || apiData?.apellidoMaterno || "",
            fechaNacimiento: b.fechaNacimiento || apiData?.fechaNacimiento || new Date().toISOString(),
            parentesco: b.parentesco || (apiData?.parentesco ? Number.parseInt(apiData.parentesco) : 0),
            email: b.email || apiData?.email || "",
            region: b.region || apiData?.region || 0,
            ciudad: b.ciudad || apiData?.ciudad || 0,
            comuna: b.comuna || apiData?.comuna || 0,
            direccion: b.direccion || apiData?.direccion || "",
            casaDepto: b.casaDepto || apiData?.casaDepto || "",
            celular: b.celular || apiData?.celular || "",
            accion: "ELIMINAR",
            estadoId: apiData?.estadoId || 0,
            porcentaje: b.porcentaje || apiData?.porcentaje || 0,
            nombreCompleto:
              b.nombreCompleto ||
              `${apiData?.nombre || b.nombre} ${apiData?.apellidoPaterno || b.apellidoPaterno} ${apiData?.apellidoMaterno || b.apellidoMaterno}`.trim(),
            rutFormateado: b.rutFormateado || `${b.rut}-${b.dv || apiData?.dv || ""}`,
            descripcionEstado: apiData?.descripcionEstado || "",
          }
        })

        return {
          NumeroPoliza: numeroPoliza,
          Beneficiarios: allBeneficiarios,
          BeneficiariosEliminados: beneficiariosEliminados,
        }
      }),
    }

    console.log("[v0] Submitting beneficiarios data:", JSON.stringify(beneficiariosData, null, 2))

    const saveResponse = await apiClient.saveBeneficiarios(beneficiariosData)

    if (!saveResponse.success) {
      setLoading(false)
      setError(saveResponse.message || "Error al guardar beneficiarios")
      return
    }

    const closeResponse = await apiClient.closeSolicitud({
      rut: asegurado.rut,
      solicitudGuid: solicitudGuid,
    })

    setLoading(false)

    if (closeResponse.success) {
      setSuccess(true)
      clearBeneficiarios()
      const { clearAuth } = useAuthStore.getState()
      const { clearCache } = usePolizasCacheStore.getState()
      setTimeout(() => {
        clearAuth()
        clearCache()
        router.push("/")
      }, 3000)
    } else {
      setError(closeResponse.message || "Error al finalizar solicitud")
    }
  }

const formatDate = (dateString: string) => {
    if (!dateString) return "N/A"
    // When using new Date(dateString) with ISO format (YYYY-MM-DD),
    // JavaScript interprets it as UTC midnight, which can shift to previous day in local timezone
    const [year, month, day] = dateString.split("-").map(Number)
    if (!year || !month || !day) return "N/A"

    // Create date with local timezone (month is 0-indexed in JavaScript)
    const date = new Date(year, month - 1, day)
    return date.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" })
  }

  const getDeletedBeneficiarioFullData = (deletedBeneficiario: any, numeroPoliza: number) => {
    // If the deleted beneficiary has complete data, return it as is
    if (deletedBeneficiario.nombre && deletedBeneficiario.apellidoPaterno && deletedBeneficiario.fechaNacimiento) {
      return deletedBeneficiario
    }

    // Otherwise, try to find the full data from the API polizas data
    const poliza = polizasData.find((p) => p.numeroPoliza === numeroPoliza)
    if (!poliza) return deletedBeneficiario

    const apiBeneficiario = poliza.beneficiarios?.find((b: any) => b.rut === deletedBeneficiario.rut)
    if (!apiBeneficiario) return deletedBeneficiario

    // Merge API data with deleted beneficiary data
    return {
      ...deletedBeneficiario,
      nombre: deletedBeneficiario.nombre || apiBeneficiario.nombre,
      apellidoPaterno: deletedBeneficiario.apellidoPaterno || apiBeneficiario.apellidoPaterno,
      apellidoMaterno: deletedBeneficiario.apellidoMaterno || apiBeneficiario.apellidoMaterno,
      dv: deletedBeneficiario.dv || apiBeneficiario.dv,
      fechaNacimiento: deletedBeneficiario.fechaNacimiento || apiBeneficiario.fechaNacimiento,
      parentesco: deletedBeneficiario.parentesco || apiBeneficiario.parentesco,
      email: deletedBeneficiario.email || apiBeneficiario.email || "",
      celular: deletedBeneficiario.celular || apiBeneficiario.celular || "",
      direccion: deletedBeneficiario.direccion || apiBeneficiario.direccion || "",
      porcentaje: deletedBeneficiario.porcentaje || apiBeneficiario.porcentaje,
    }
  }

  const handleLogout = () => {
    const { clearAuth } = useAuthStore.getState()
    const { clearCache } = usePolizasCacheStore.getState()
    clearAuth()
    clearCache()
    clearBeneficiarios()
    router.push("/")
  }

  if (success) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar onLogoutClick={handleLogout} />
        <main className="flex flex-1 items-center justify-center bg-gradient-to-br from-[var(--color-dove)] to-[var(--color-z-white)] px-4">
          <Card className="w-full max-w-md text-center shadow-lg">
            <CardHeader>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <CardTitle className="text-2xl text-[var(--color-z-blue)]">Solicitud Completada</CardTitle>
              <CardDescription className="text-base">
                Tu solicitud de beneficiarios ha sido procesada exitosamente. Serás redirigido al inicio.
              </CardDescription>
            </CardHeader>
          </Card>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen flex-col">
        <Navbar onLogoutClick={handleLogout} />
        <main className="flex-1 bg-gradient-to-br from-[var(--color-dove)] to-[var(--color-z-white)] px-4 py-8">
          <div className="mx-auto max-w-4xl">
            <div className="mb-6">
              <Button variant="ghost" onClick={() => router.back()} className="mb-4 gap-2">
                <ArrowLeft className="h-4 w-4" />
                Volver
              </Button>
              <h1 className="text-3xl font-bold text-[var(--color-z-blue)]">Resumen de Solicitud</h1>
              <p className="mt-2 text-muted-foreground">Revisa y confirma los cambios antes de finalizar</p>
            </div>

            {error && (
              <Alert variant="destructive" className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {!validation.isValid && (
              <Alert variant="destructive" className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-2">
                    <p className="font-semibold">Las siguientes pólizas no cumplen con el 100% de cobertura:</p>
                    <ul className="list-disc list-inside space-y-1">
                      {validation.invalidPolizas.map((p) => (
                        <li key={p.numero}>
                          Póliza N° {p.numero}: {p.total}% asignado
                          {p.faltante > 0 ? ` (falta ${p.faltante}%)` : ` (excede por ${Math.abs(p.faltante)}%)`}
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push("/polizas")}
                      className="mt-2 w-full border-red-600 text-red-600 hover:bg-red-50"
                    >
                      Ir a Pólizas para Ajustar
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* <div className="mb-6 grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <FileText className="h-5 w-5 text-[var(--color-z-blue)]" />
                    Pólizas
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-[var(--color-z-blue)]">{polizasWithChanges.length}</p>
                  <p className="text-sm text-muted-foreground">con cambios</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Users className="h-5 w-5 text-[var(--color-z-blue)]" />
                    Beneficiarios
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-[var(--color-z-blue)]">{getTotalBeneficiarios()}</p>
                  <p className="text-sm text-muted-foreground">activos</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Edit className="h-5 w-5 text-[var(--color-z-blue)]" />
                    Acciones
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-[var(--color-z-blue)]">{getTotalActions()}</p>
                  <p className="text-sm text-muted-foreground">totales</p>
                </CardContent>
              </Card>
            </div> */}

            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Detalle de Cambios</CardTitle>
                <CardDescription>Cambios agrupados por póliza</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {polizasWithChanges.map((numeroPoliza) => {
                  const added = addedBeneficiarios.filter((b) => b.numeroPoliza === numeroPoliza)
                  const modified = modifiedBeneficiarios.filter((b) => b.numeroPoliza === numeroPoliza)
                  const deleted = deletedBeneficiarios.filter((b) => b.numeroPoliza === numeroPoliza)

                  return (
                    <div key={numeroPoliza}>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-[var(--color-z-blue)]" />
                          <h3 className="font-semibold text-[var(--color-z-blue)]">Póliza N° {numeroPoliza}</h3>
                        </div>
                        <div className="flex gap-2">
                          {added.length > 0 && (
                            <Badge variant="default" className="bg-green-600">
                              <UserPlus className="h-3 w-3 mr-1" />
                              {added.length} Agregados
                            </Badge>
                          )}
                          {modified.length > 0 && (
                            <Badge variant="default" className="bg-amber-600">
                              <Edit className="h-3 w-3 mr-1" />
                              {modified.length} Modificados
                            </Badge>
                          )}
                          {deleted.length > 0 && (
                            <Badge variant="destructive">
                              <Trash2 className="h-3 w-3 mr-1" />
                              {deleted.length} Eliminados
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="mb-3 rounded-lg border-2 border-[var(--color-z-blue)] bg-blue-50 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[var(--color-z-blue)]">Cobertura Total:</span>
                          <Badge
                            variant={(() => {
                              const poliza = polizasData.find((p) => p.numeroPoliza === numeroPoliza)
                              if (!poliza) return "secondary"
                              const total = getTotalPercentageByPoliza(numeroPoliza, poliza.beneficiarios)
                              return total === 100 || total === 0 ? "default" : "destructive"
                            })()}
                            className={(() => {
                              const poliza = polizasData.find((p) => p.numeroPoliza === numeroPoliza)
                              if (!poliza) return ""
                              const total = getTotalPercentageByPoliza(numeroPoliza, poliza.beneficiarios)
                              return total === 100 ? "bg-green-600" : ""
                            })()}
                          >
                            {(() => {
                              const poliza = polizasData.find((p) => p.numeroPoliza === numeroPoliza)
                              if (!poliza) return "N/A"
                              const total = getTotalPercentageByPoliza(numeroPoliza, poliza.beneficiarios)
                              return `${total}%`
                            })()}
                          </Badge>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {added.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold text-green-700 mb-2 flex items-center gap-2">
                              <UserPlus className="h-4 w-4" />
                              Beneficiarios Agregados
                            </h4>
                            <div className="space-y-2">
                              {added.map((beneficiario, index) => (
                                <div key={index} className="rounded-lg border-2 border-green-200 bg-green-50 p-4">
                                  <div className="space-y-3">
                                    <div className="flex items-start justify-between">
                                      <div className="flex-1">
                                        <p className="font-semibold text-lg text-foreground">
                                          {beneficiario.nombre} {beneficiario.apellidoPaterno}{" "}
                                          {beneficiario.apellidoMaterno}
                                        </p>
                                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                          <span className="font-medium">RUT:</span>{" "}
                                          {formatRut(`${beneficiario.rut}${beneficiario.dv}`)}
                                        </p>
                                      </div>
                                      <Badge className="bg-green-600 text-white">{beneficiario.porcentaje}%</Badge>
                                    </div>

                                    <Separator />

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                      <div className="flex items-center gap-2 text-muted-foreground">
                                        <Calendar className="h-4 w-4 text-[var(--color-z-blue)]" />
                                        <span className="font-medium">F. Nacimiento:</span>
                                        <span>{formatDate(beneficiario.fechaNacimiento)}</span>
                                      </div>
                                      <div className="flex items-center gap-2 text-muted-foreground">
                                        <Users className="h-4 w-4 text-[var(--color-z-blue)]" />
                                        <span className="font-medium">Parentesco:</span>
                                        <span>{getParentescoLabel(beneficiario.parentesco)}</span>
                                      </div>
                                      {beneficiario.email && (
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                          <Mail className="h-4 w-4 text-[var(--color-z-blue)]" />
                                          <span className="truncate">{beneficiario.email}</span>
                                        </div>
                                      )}
                                      {beneficiario.celular && (
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                          <Phone className="h-4 w-4 text-[var(--color-z-blue)]" />
                                          <span>{beneficiario.celular}</span>
                                        </div>
                                      )}
                                      {beneficiario.direccion && (
                                        <div className="flex items-center gap-2 text-muted-foreground col-span-full">
                                          <MapPin className="h-4 w-4 text-[var(--color-z-blue)]" />
                                          <span className="truncate">{beneficiario.direccion}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {modified.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold text-amber-700 mb-2 flex items-center gap-2">
                              <Edit className="h-4 w-4" />
                              Beneficiarios Modificados
                            </h4>
                            <div className="space-y-2">
                              {modified.map((beneficiario, index) => (
                                <div key={index} className="rounded-lg border-2 border-amber-200 bg-amber-50 p-4">
                                  <div className="space-y-3">
                                    <div className="flex items-start justify-between">
                                      <div className="flex-1">
                                        <p className="font-semibold text-lg text-foreground">
                                          {beneficiario.nombre} {beneficiario.apellidoPaterno}{" "}
                                          {beneficiario.apellidoMaterno}
                                        </p>
                                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                          <span className="font-medium">RUT:</span>{" "}
                                          {formatRut(`${beneficiario.rut}${beneficiario.dv}`)}
                                        </p>
                                      </div>
                                      <Badge className="bg-amber-600 text-white">{beneficiario.porcentaje}%</Badge>
                                    </div>

                                    <Separator />

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                      <div className="flex items-center gap-2 text-muted-foreground">
                                        <Calendar className="h-4 w-4 text-[var(--color-z-blue)]" />
                                        <span className="font-medium">F. Nacimiento:</span>
                                        <span>{formatDate(beneficiario.fechaNacimiento)}</span>
                                      </div>
                                      <div className="flex items-center gap-2 text-muted-foreground">
                                        <Users className="h-4 w-4 text-[var(--color-z-blue)]" />
                                        <span className="font-medium">Parentesco:</span>
                                        <span>{getParentescoLabel(beneficiario.parentesco)}</span>
                                      </div>
                                      {beneficiario.email && (
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                          <Mail className="h-4 w-4 text-[var(--color-z-blue)]" />
                                          <span className="truncate">{beneficiario.email}</span>
                                        </div>
                                      )}
                                      {beneficiario.celular && (
                                        <div className="flex items-center gap-2 text-muted-foreground">
                                          <Phone className="h-4 w-4 text-[var(--color-z-blue)]" />
                                          <span>{beneficiario.celular}</span>
                                        </div>
                                      )}
                                      {beneficiario.direccion && (
                                        <div className="flex items-center gap-2 text-muted-foreground col-span-full">
                                          <MapPin className="h-4 w-4 text-[var(--color-z-blue)]" />
                                          <span className="truncate">{beneficiario.direccion}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {deleted.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold text-red-700 mb-2 flex items-center gap-2">
                              <Trash2 className="h-4 w-4" />
                              Beneficiarios Eliminados
                            </h4>
                            <div className="space-y-2">
                              {deleted.map((deletedBeneficiario, index) => {
                                const beneficiario = getDeletedBeneficiarioFullData(deletedBeneficiario, numeroPoliza)

                                return (
                                  <div key={index} className="rounded-lg border-2 border-red-200 bg-red-50 p-4">
                                    <div className="space-y-3">
                                      <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                          <p className="font-semibold text-lg text-foreground">
                                            {beneficiario.nombre || "Sin nombre"} {beneficiario.apellidoPaterno || ""}{" "}
                                            {beneficiario.apellidoMaterno || ""}
                                          </p>
                                          <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                            <span className="font-medium">RUT:</span>{" "}
                                            {formatRut(`${beneficiario.rut}${beneficiario.dv || ""}`)}
                                          </p>
                                        </div>
                                        <Badge variant="destructive" className="bg-red-600 text-white">
                                          {beneficiario.porcentaje ? `${beneficiario.porcentaje}%` : "Eliminado"}
                                        </Badge>
                                      </div>

                                      {(beneficiario.fechaNacimiento ||
                                        beneficiario.parentesco ||
                                        beneficiario.email ||
                                        beneficiario.celular ||
                                        beneficiario.direccion) && (
                                        <>
                                          <Separator />

                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                            {beneficiario.fechaNacimiento && (
                                              <div className="flex items-center gap-2 text-muted-foreground">
                                                <Calendar className="h-4 w-4 text-[var(--color-z-blue)]" />
                                                <span className="font-medium">F. Nacimiento:</span>
                                                <span>{formatDate(beneficiario.fechaNacimiento)}</span>
                                              </div>
                                            )}
                                            {beneficiario.parentesco !== undefined && beneficiario.parentesco !== 0 && (
                                              <div className="flex items-center gap-2 text-muted-foreground">
                                                <Users className="h-4 w-4 text-[var(--color-z-blue)]" />
                                                <span className="font-medium">Parentesco:</span>
                                                <span>{getParentescoLabel(beneficiario.parentesco)}</span>
                                              </div>
                                            )}
                                            {beneficiario.email && (
                                              <div className="flex items-center gap-2 text-muted-foreground">
                                                <Mail className="h-4 w-4 text-[var(--color-z-blue)]" />
                                                <span className="truncate">{beneficiario.email}</span>
                                              </div>
                                            )}
                                            {beneficiario.celular && (
                                              <div className="flex items-center gap-2 text-muted-foreground">
                                                <Phone className="h-4 w-4 text-[var(--color-z-blue)]" />
                                                <span>{beneficiario.celular}</span>
                                              </div>
                                            )}
                                            {beneficiario.direccion && (
                                              <div className="flex items-center gap-2 text-muted-foreground col-span-full">
                                                <MapPin className="h-4 w-4 text-[var(--color-z-blue)]" />
                                                <span className="truncate">{beneficiario.direccion}</span>
                                              </div>
                                            )}
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Finalizar Solicitud</CardTitle>
                <CardDescription>Ingresa el código de verificación para confirmar</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="otp">Código de Verificación</Label>
                    <Input
                      id="otp"
                      placeholder="Ingresa el código"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      disabled={loading}
                      maxLength={6}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]"
                    disabled={loading || !validation.isValid}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Procesando...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Finalizar Solicitud
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </main>
        <Footer />
      </div>
    </ProtectedRoute>
  )
}
