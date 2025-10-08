"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { BeneficiarioModal } from "@/components/beneficiario-modal"
import { DeleteConfirmationDialog } from "@/components/delete-confirmation-dialog"
import { SmartDeleteDialog } from "@/components/smart-delete-dialog"
import { ProtectedRoute } from "@/components/protected-route"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  AlertCircle,
  Plus,
  Trash2,
  CheckCircle,
  UserPlus,
  Percent,
  Edit,
  Undo2,
  History,
  FileCheck,
  Copy,
} from "lucide-react"
import { apiClient, type Poliza, type ApiBeneficiario } from "@/lib/api"
import { getAuth } from "@/lib/auth"
import {
  getAllBeneficiarios,
  deleteBeneficiario,
  markApiBeneficiarioForDeletion,
  unmarkApiBeneficiarioFromDeletion,
  isApiBeneficiarioMarkedForDeletion,
  getModifiedApiBeneficiario,
  hasAnyChanges,
  getTotalPercentageByPoliza,
  getActionsForPoliza,
  replicateActionsToPolizas,
  removeReplicatedActions,
  type BeneficiarioLocal,
  markApiBeneficiarioAsModified,
  updateBeneficiario,
} from "@/lib/beneficiarios-storage"
import { roundPercentage, isComplete, normalizePercentages, distributePercentageEqually } from "@/lib/percentage-utils"

import { useAuthStore } from "@/lib/stores/auth-store"
import { usePolizasCacheStore } from "@/lib/stores/polizas-cache-store"
import { useBeneficiariosStore } from "@/lib/stores/beneficiarios-store"

export default function PolizasPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const { polizas: cachedPolizas, setPolizas: setCachedPolizas, shouldRefetch } = usePolizasCacheStore()
  const { asegurado } = useAuthStore()
  const [polizas, setPolizas] = useState<Poliza[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>("")
  const [selectedPoliza, setSelectedPoliza] = useState<number | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [beneficiariosByPoliza, setBeneficiariosByPoliza] = useState<Record<number, BeneficiarioLocal[]>>({})
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [beneficiaryToDelete, setBeneficiaryToDelete] = useState<{ id: string; name: string } | null>(null)
  const [apiDeleteDialogOpen, setApiDeleteDialogOpen] = useState(false)
  const [apiBeneficiaryToDelete, setApiBeneficiaryToDelete] = useState<{
    id: number
    rut: number
    numeroPoliza: number
    name: string
  } | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [beneficiaryToEdit, setBeneficiaryToEdit] = useState<ApiBeneficiario | null>(null)
  const [deletedApiBeneficiaries, setDeletedApiBeneficiaries] = useState<Set<number>>(new Set())
  const [hasChanges, setHasChanges] = useState(false)
  const [smartDeleteDialogOpen, setSmartDeleteDialogOpen] = useState(false)
  const [smartDeleteData, setSmartDeleteData] = useState<{
    beneficiary: {
      id: number | string // Allow both number and string for ID
      rut: number
      numeroPoliza: number
      name: string
      percentage: number
      type: "api" | "added"
    }
    remainingBeneficiaries: Array<{ id: number; name: string; percentage: number }>
    totalAfterDeletion: number
  } | null>(null)

  const [replicationEnabled, setReplicationEnabled] = useState<Record<number, boolean>>({})
  const [firstCompletedPoliza, setFirstCompletedPoliza] = useState<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!asegurado) {
      router.push("/")
      return
    }

    if (shouldRefetch()) {
      console.log("[v0] Cache expired or empty, fetching from API")
      loadPolizas(asegurado.rut)
    } else {
      console.log("[v0] Using cached polizas data")
      setPolizas(cachedPolizas)
      setLoading(false)
    }

    loadBeneficiarios()
  }, [router, asegurado, shouldRefetch, cachedPolizas])

  useEffect(() => {
    if (polizas.length > 0) {
      const deleted = new Set<number>()
      polizas.forEach((poliza) => {
        poliza.beneficiarios?.forEach((b) => {
          if (isApiBeneficiarioMarkedForDeletion(b.id)) {
            deleted.add(b.id)
          }
        })
      })
      setDeletedApiBeneficiaries(deleted)
    }
  }, [polizas])

  useEffect(() => {
    if (mounted) {
      setHasChanges(hasAnyChanges())
    }
  }, [mounted, beneficiariosByPoliza, deletedApiBeneficiaries])

  useEffect(() => {
    if (!mounted || polizas.length <= 1) return

    // Find the first policy that has 100% and has changes
    for (const poliza of polizas) {
      const apiBeneficiarios = poliza.beneficiarios || []
      const totalPercentage = getTotalPercentageByPoliza(poliza.numeroPoliza, apiBeneficiarios)
      const actions = getActionsForPoliza(poliza.numeroPoliza)
      const hasActions = actions.added.length > 0 || actions.modified.length > 0 || actions.deleted.length > 0

      if (isComplete(totalPercentage) && hasActions) {
        // Only set if not already set
        if (firstCompletedPoliza === null) {
          setFirstCompletedPoliza(poliza.numeroPoliza)
        }
        break
      }
    }
  }, [mounted, polizas, beneficiariosByPoliza, deletedApiBeneficiaries, firstCompletedPoliza])

  const loadPolizas = async (rut: number) => {
    setLoading(true)
    setError("")

    const response = await apiClient.getPolizas(rut)

    setLoading(false)

    if (response.success && response.data) {
      if (response.data.length > 0) {
        setCachedPolizas(response.data)
        setPolizas(response.data)
      } else {
        setError("No tiene pólizas asociadas")
      }
    } else {
      setError(response.message || "Error al cargar pólizas")
    }
  }

  const loadBeneficiarios = () => {
    const allBeneficiarios = getAllBeneficiarios()
    const grouped: Record<number, BeneficiarioLocal[]> = {}

    for (const beneficiario of allBeneficiarios) {
      if (!grouped[beneficiario.numeroPoliza]) {
        grouped[beneficiario.numeroPoliza] = []
      }
      grouped[beneficiario.numeroPoliza].push(beneficiario)
    }

    setBeneficiariosByPoliza(grouped)
  }

  const handleReplicationToggle = (numeroPoliza: number, enabled: boolean) => {
    if (enabled) {
      // Replicate actions to all other policies
      const targetPolizas = polizas.filter((p) => p.numeroPoliza !== numeroPoliza).map((p) => p.numeroPoliza)

      // Build API beneficiaries map
      const apiBeneficiariosByPoliza: Record<number, Array<{ id: number; rut: number; porcentaje: number }>> = {}
      for (const poliza of polizas) {
        apiBeneficiariosByPoliza[poliza.numeroPoliza] =
          poliza.beneficiarios?.map((b) => ({
            id: b.id,
            rut: b.rut,
            porcentaje: b.porcentaje,
          })) || []
      }

      // Replicate actions
      replicateActionsToPolizas(numeroPoliza, targetPolizas, apiBeneficiariosByPoliza)

      // Update state
      setReplicationEnabled((prev) => ({ ...prev, [numeroPoliza]: true }))
    } else {
      // Revert replication - remove replicated actions from other policies
      const targetPolizas = polizas.filter((p) => p.numeroPoliza !== numeroPoliza).map((p) => p.numeroPoliza)
      removeReplicatedActions(targetPolizas)

      // Update state
      setReplicationEnabled((prev) => ({ ...prev, [numeroPoliza]: false }))
    }

    // Reload beneficiaries and refresh
    loadBeneficiarios()
    setHasChanges(hasAnyChanges())

    // Force reload to show updated data
    setTimeout(() => {
      if (asegurado) {
        loadPolizas(asegurado.rut)
      }
    }, 100)
  }

  const handleAddBeneficiary = (numeroPoliza: number) => {
    setSelectedPoliza(numeroPoliza)
    setEditMode(false)
    setBeneficiaryToEdit(null)
    setModalOpen(true)
  }

  const handleEditApiBeneficiary = (numeroPoliza: number, beneficiario: ApiBeneficiario) => {
    const modified = getModifiedApiBeneficiario(beneficiario.id)
    const dataToEdit = modified || beneficiario

    setSelectedPoliza(numeroPoliza)
    setEditMode(true)
    setBeneficiaryToEdit(dataToEdit as ApiBeneficiario)
    setModalOpen(true)
  }

  const handleBeneficiaryAdded = () => {
    loadBeneficiarios()
    setHasChanges(hasAnyChanges())
  }

  const handleDeleteBeneficiary = (id: string, name: string) => {
    const beneficiario = Object.values(beneficiariosByPoliza)
      .flat()
      .find((b) => b.id === id)

    if (!beneficiario) return

    const numeroPoliza = beneficiario.numeroPoliza
    const poliza = polizas.find((p) => p.numeroPoliza === numeroPoliza)
    if (!poliza) return

    // Get all beneficiaries for this policy
    const apiBeneficiarios = poliza.beneficiarios || []
    const addedBeneficiarios = beneficiariosByPoliza[numeroPoliza] || []

    // Calculate remaining beneficiaries after deletion (excluding the one being deleted)
    const remainingApiBeneficiarios = apiBeneficiarios.filter((b) => !deletedApiBeneficiaries.has(b.id))
    const remainingAddedBeneficiarios = addedBeneficiarios.filter((b) => b.id !== id)

    // Get modified versions if they exist
    const remainingWithModifications = remainingApiBeneficiarios.map((b) => {
      const modified = getModifiedApiBeneficiario(b.id)
      return modified || b
    })

    const allRemainingBeneficiaries = [
      ...remainingWithModifications.map((b) => ({
        id: b.id,
        name: `${b.nombre} ${b.apellidoPaterno}`,
        percentage: b.porcentaje,
      })),
      ...remainingAddedBeneficiarios.map((b) => ({
        id: Number.parseInt(b.id), // Keep as number for calculation purposes
        name: `${b.nombre} ${b.apellidoPaterno}`,
        percentage: b.porcentaje,
      })),
    ]

    // Calculate total after deletion
    const totalAfterDeletion = allRemainingBeneficiaries.reduce((sum, b) => sum + b.percentage, 0)

    // Show info dialog if there are remaining beneficiaries
    if (allRemainingBeneficiaries.length > 0) {
      setSmartDeleteData({
        beneficiary: {
          id: id, // Keep as string for added beneficiaries
          rut: beneficiario.rut,
          numeroPoliza: numeroPoliza,
          name: name,
          percentage: beneficiario.porcentaje,
          type: "added",
        },
        remainingBeneficiaries: allRemainingBeneficiaries,
        totalAfterDeletion: totalAfterDeletion,
      })
      setSmartDeleteDialogOpen(true)
    } else {
      // No remaining beneficiaries, just delete
      performDeleteBeneficiary(id, numeroPoliza)
    }
  }

  const performDeleteBeneficiary = (id: string, numeroPoliza: number) => {
    const beneficiario = Object.values(beneficiariosByPoliza)
      .flat()
      .find((b) => b.id === id)

    if (!beneficiario) return

    const poliza = polizas.find((p) => p.numeroPoliza === numeroPoliza)
    if (!poliza) return

    // Get all beneficiaries for this policy
    const apiBeneficiarios = poliza.beneficiarios || []
    const addedBeneficiarios = beneficiariosByPoliza[numeroPoliza] || []

    // Calculate remaining beneficiaries after deletion (excluding the one being deleted)
    const remainingApiBeneficiarios = apiBeneficiarios.filter((b) => !deletedApiBeneficiaries.has(b.id))
    const remainingAddedBeneficiarios = addedBeneficiarios.filter((b) => b.id !== id)

    // Get modified versions if they exist
    const remainingWithModifications = remainingApiBeneficiarios.map((b) => {
      const modified = getModifiedApiBeneficiario(b.id)
      return modified || b
    })

    const allRemainingBeneficiaries = [
      ...remainingWithModifications.map((b) => ({
        id: b.id,
        type: "api" as const,
        percentage: b.porcentaje,
      })),
      ...remainingAddedBeneficiarios.map((b) => ({
        id: b.id,
        type: "added" as const,
        percentage: b.porcentaje,
      })),
    ]

    // Delete the beneficiary
    deleteBeneficiario(id)

    // If there are remaining beneficiaries, redistribute the percentage
    if (allRemainingBeneficiaries.length > 0) {
      const currentTotal = allRemainingBeneficiaries.reduce((sum, b) => sum + b.percentage, 0)
      const deletedPercentage = beneficiario.porcentaje
      const totalAfterRedistribution = currentTotal + deletedPercentage

      // If total would exceed 100%, normalize all percentages to sum to 100%
      if (totalAfterRedistribution > 100) {
        const existingPercentages = allRemainingBeneficiaries.map((b) => b.percentage)
        const normalizedPercentages = normalizePercentages(existingPercentages)

        allRemainingBeneficiaries.forEach((remaining, index) => {
          const normalizedPercentage = normalizedPercentages[index]

          if (remaining.type === "api") {
            const apiBeneficiario = poliza.beneficiarios?.find((b) => b.id === remaining.id)
            if (apiBeneficiario) {
              markApiBeneficiarioAsModified({
                id: apiBeneficiario.id,
                numeroPoliza: numeroPoliza,
                tipoBeneficiario: "PRIMARIO",
                rut: apiBeneficiario.rut,
                dv: apiBeneficiario.dv,
                nombre: apiBeneficiario.nombre,
                apellidoPaterno: apiBeneficiario.apellidoPaterno,
                apellidoMaterno: apiBeneficiario.apellidoMaterno,
                fechaNacimiento: apiBeneficiario.fechaNacimiento,
                parentesco: typeof apiBeneficiario.parentesco === "string" ? 0 : apiBeneficiario.parentesco,
                email: "",
                region: 0,
                ciudad: 0,
                comuna: 0,
                direccion: "",
                casaDepto: "",
                celular: "",
                porcentaje: normalizedPercentage,
              })
            }
          } else {
            const addedBeneficiario = remainingAddedBeneficiarios.find((b) => b.id === remaining.id)
            if (addedBeneficiario) {
              updateBeneficiario(addedBeneficiario.id, {
                ...addedBeneficiario,
                porcentaje: normalizedPercentage,
              })
            }
          }
        })
      } else {
        // Normal redistribution: add equal share to each beneficiary
        const existingPercentages = allRemainingBeneficiaries.map((b) => b.percentage)
        const redistributedPercentages = distributePercentageEqually(
          deletedPercentage,
          allRemainingBeneficiaries.length,
          existingPercentages,
        )

        allRemainingBeneficiaries.forEach((remaining, index) => {
          const newPercentage = redistributedPercentages[index]

          if (remaining.type === "api") {
            const apiBeneficiario = poliza.beneficiarios?.find((b) => b.id === remaining.id)
            if (apiBeneficiario) {
              markApiBeneficiarioAsModified({
                id: apiBeneficiario.id,
                numeroPoliza: numeroPoliza,
                tipoBeneficiario: "PRIMARIO",
                rut: apiBeneficiario.rut,
                dv: apiBeneficiario.dv,
                nombre: apiBeneficiario.nombre,
                apellidoPaterno: apiBeneficiario.apellidoPaterno,
                apellidoMaterno: apiBeneficiario.apellidoMaterno,
                fechaNacimiento: apiBeneficiario.fechaNacimiento,
                parentesco: typeof apiBeneficiario.parentesco === "string" ? 0 : apiBeneficiario.parentesco,
                email: "",
                region: 0,
                ciudad: 0,
                comuna: 0,
                direccion: "",
                casaDepto: "",
                celular: "",
                porcentaje: newPercentage,
              })
            }
          } else {
            const addedBeneficiario = remainingAddedBeneficiarios.find((b) => b.id === remaining.id)
            if (addedBeneficiario) {
              updateBeneficiario(addedBeneficiario.id, {
                ...addedBeneficiario,
                porcentaje: newPercentage,
              })
            }
          }
        })
      }
    }

    loadBeneficiarios()
    setHasChanges(hasAnyChanges())

    // Reload polizas to show updated percentages
    setTimeout(() => {
      if (asegurado) {
        loadPolizas(asegurado.rut)
      }
    }, 100)
  }

  const handleDeleteApiBeneficiary = (id: number, rut: number, numeroPoliza: number, name: string) => {
    const poliza = polizas.find((p) => p.numeroPoliza === numeroPoliza)
    if (!poliza) return

    const beneficiario = poliza.beneficiarios?.find((b) => b.id === id)
    if (!beneficiario) return

    const modified = getModifiedApiBeneficiario(beneficiario.id)
    const currentBeneficiario = modified || beneficiario
    const currentPercentage = currentBeneficiario.porcentaje

    // Get all beneficiaries for this policy (API + added + modified)
    const apiBeneficiarios = poliza.beneficiarios || []
    const addedBeneficiarios = beneficiariosByPoliza[numeroPoliza] || []

    // Calculate remaining beneficiaries after deletion
    const remainingApiBeneficiarios = apiBeneficiarios.filter((b) => b.id !== id && !deletedApiBeneficiaries.has(b.id))

    // Get modified versions if they exist
    const remainingWithModifications = remainingApiBeneficiarios.map((b) => {
      const modified = getModifiedApiBeneficiario(b.id)
      return modified || b
    })

    const allRemainingBeneficiaries = [
      ...remainingWithModifications.map((b) => ({
        id: b.id,
        name: `${b.nombre} ${b.apellidoPaterno}`,
        percentage: b.porcentaje,
      })),
      ...addedBeneficiarios.map((b) => ({
        id: Number.parseInt(b.id),
        name: `${b.nombre} ${b.apellidoPaterno}`,
        percentage: b.porcentaje,
      })),
    ]

    // Calculate total after deletion
    const totalAfterDeletion = allRemainingBeneficiaries.reduce((sum, b) => sum + b.percentage, 0)

    // Show info dialog if there are remaining beneficiaries
    if (allRemainingBeneficiaries.length > 0) {
      setSmartDeleteData({
        beneficiary: {
          id: id,
          rut: rut,
          numeroPoliza: numeroPoliza,
          name: name,
          percentage: currentPercentage, // Use current percentage instead of original
          type: "api",
        },
        remainingBeneficiaries: allRemainingBeneficiaries,
        totalAfterDeletion: totalAfterDeletion,
      })
      setSmartDeleteDialogOpen(true)
    } else {
      // No remaining beneficiaries, just delete
      performDeleteApiBeneficiary(id, rut, numeroPoliza)
    }
  }

  const performDeleteApiBeneficiary = (id: number, rut: number, numeroPoliza: number) => {
    const poliza = polizas.find((p) => p.numeroPoliza === numeroPoliza)
    if (!poliza) return

    const beneficiario = poliza.beneficiarios?.find((b) => b.id === id)
    if (!beneficiario) return

    const modified = getModifiedApiBeneficiario(beneficiario.id)
    const currentBeneficiario = modified || beneficiario
    const currentPercentage = currentBeneficiario.porcentaje

    // Get all beneficiaries for this policy (API + added + modified)
    const apiBeneficiarios = poliza.beneficiarios || []
    const addedBeneficiarios = beneficiariosByPoliza[numeroPoliza] || []

    // Calculate remaining beneficiaries after deletion
    const remainingApiBeneficiarios = apiBeneficiarios.filter((b) => b.id !== id && !deletedApiBeneficiaries.has(b.id))

    // Get modified versions if they exist
    const remainingWithModifications = remainingApiBeneficiarios.map((b) => {
      const modified = getModifiedApiBeneficiario(b.id)
      return modified || b
    })

    const allRemainingBeneficiaries = [
      ...remainingWithModifications.map((b) => ({
        id: b.id,
        type: "api" as const,
        percentage: b.porcentaje,
      })),
      ...addedBeneficiarios.map((b) => ({
        id: b.id,
        type: "added" as const,
        percentage: b.porcentaje,
      })),
    ]

    // Mark for deletion
    markApiBeneficiarioForDeletion({
      id: beneficiario.id,
      numeroPoliza: numeroPoliza,
      tipoBeneficiario: "PRIMARIO",
      rut: beneficiario.rut,
      dv: beneficiario.dv,
      nombre: beneficiario.nombre,
      apellidoPaterno: beneficiario.apellidoPaterno,
      apellidoMaterno: beneficiario.apellidoMaterno,
      fechaNacimiento: beneficiario.fechaNacimiento,
      parentesco: typeof beneficiario.parentesco === "string" ? 0 : beneficiario.parentesco,
      email: "",
      region: 0,
      ciudad: 0,
      comuna: 0,
      direccion: "",
      casaDepto: "",
      celular: "",
      porcentaje: currentPercentage, // Use current percentage
    })

    // If there are remaining beneficiaries, redistribute the percentage
    if (allRemainingBeneficiaries.length > 0) {
      const currentTotal = allRemainingBeneficiaries.reduce((sum, b) => sum + b.percentage, 0)
      const deletedPercentage = currentPercentage
      const totalAfterRedistribution = currentTotal + deletedPercentage

      // If total would exceed 100%, normalize all percentages to sum to 100%
      if (totalAfterRedistribution > 100) {
        const existingPercentages = allRemainingBeneficiaries.map((b) => b.percentage)
        const normalizedPercentages = normalizePercentages(existingPercentages)

        allRemainingBeneficiaries.forEach((remaining, index) => {
          const normalizedPercentage = normalizedPercentages[index]

          if (remaining.type === "api") {
            const apiBeneficiario = poliza.beneficiarios?.find((b) => b.id === remaining.id)
            if (apiBeneficiario) {
              markApiBeneficiarioAsModified({
                id: apiBeneficiario.id,
                numeroPoliza: numeroPoliza,
                tipoBeneficiario: "PRIMARIO",
                rut: apiBeneficiario.rut,
                dv: apiBeneficiario.dv,
                nombre: apiBeneficiario.nombre,
                apellidoPaterno: apiBeneficiario.apellidoPaterno,
                apellidoMaterno: apiBeneficiario.apellidoMaterno,
                fechaNacimiento: apiBeneficiario.fechaNacimiento,
                parentesco: typeof apiBeneficiario.parentesco === "string" ? 0 : apiBeneficiario.parentesco,
                email: "",
                region: 0,
                ciudad: 0,
                comuna: 0,
                direccion: "",
                casaDepto: "",
                celular: "",
                porcentaje: normalizedPercentage,
              })
            }
          } else {
            const addedBeneficiario = addedBeneficiarios.find((b) => b.id === remaining.id)
            if (addedBeneficiario) {
              updateBeneficiario(addedBeneficiario.id, {
                ...addedBeneficiario,
                porcentaje: normalizedPercentage,
              })
            }
          }
        })
      } else {
        // Normal redistribution: add equal share to each beneficiary
        const existingPercentages = allRemainingBeneficiaries.map((b) => b.percentage)
        const redistributedPercentages = distributePercentageEqually(
          deletedPercentage,
          allRemainingBeneficiaries.length,
          existingPercentages,
        )

        allRemainingBeneficiaries.forEach((remaining, index) => {
          const newPercentage = redistributedPercentages[index]

          if (remaining.type === "api") {
            const apiBeneficiario = poliza.beneficiarios?.find((b) => b.id === remaining.id)
            if (apiBeneficiario) {
              markApiBeneficiarioAsModified({
                id: apiBeneficiario.id,
                numeroPoliza: numeroPoliza,
                tipoBeneficiario: "PRIMARIO",
                rut: apiBeneficiario.rut,
                dv: apiBeneficiario.dv,
                nombre: apiBeneficiario.nombre,
                apellidoPaterno: apiBeneficiario.apellidoPaterno,
                apellidoMaterno: apiBeneficiario.apellidoMaterno,
                fechaNacimiento: apiBeneficiario.fechaNacimiento,
                parentesco: typeof apiBeneficiario.parentesco === "string" ? 0 : apiBeneficiario.parentesco,
                email: "",
                region: 0,
                ciudad: 0,
                comuna: 0,
                direccion: "",
                casaDepto: "",
                celular: "",
                porcentaje: newPercentage,
              })
            }
          } else {
            const addedBeneficiario = addedBeneficiarios.find((b) => b.id === remaining.id)
            if (addedBeneficiario) {
              updateBeneficiario(addedBeneficiario.id, {
                ...addedBeneficiario,
                porcentaje: newPercentage,
              })
            }
          }
        })
      }
    }

    setDeletedApiBeneficiaries((prev) => new Set(prev).add(id))
    loadBeneficiarios()
    setHasChanges(hasAnyChanges())

    // Reload polizas to show updated percentages
    setTimeout(() => {
      if (asegurado) {
        loadPolizas(asegurado.rut)
      }
    }, 100)
  }

  const confirmDelete = () => {
    if (beneficiaryToDelete) {
      deleteBeneficiario(beneficiaryToDelete.id)
      loadBeneficiarios()
      setBeneficiaryToDelete(null)
      setHasChanges(hasAnyChanges())
    }
  }

  const confirmApiDelete = () => {
    if (apiBeneficiaryToDelete) {
      markApiBeneficiarioForDeletion({
        id: apiBeneficiaryToDelete.id,
        numeroPoliza: apiBeneficiaryToDelete.numeroPoliza,
        tipoBeneficiario: "PRIMARIO",
        rut: apiBeneficiaryToDelete.rut,
        dv: "",
        nombre: "",
        apellidoPaterno: "",
        apellidoMaterno: "",
        fechaNacimiento: "",
        parentesco: 0,
        email: "",
        region: 0,
        ciudad: 0,
        comuna: 0,
        direccion: "",
        casaDepto: "",
        celular: "",
        porcentaje: 0,
      })
      setDeletedApiBeneficiaries((prev) => new Set(prev).add(apiBeneficiaryToDelete.id))
      setApiBeneficiaryToDelete(null)
      setHasChanges(hasAnyChanges())
    }
  }

  const handleConfirmSmartDelete = () => {
    if (smartDeleteData) {
      const { beneficiary } = smartDeleteData

      if (beneficiary.type === "api") {
        performDeleteApiBeneficiary(beneficiary.id as number, beneficiary.rut, beneficiary.numeroPoliza)
      } else {
        performDeleteBeneficiary(beneficiary.id as string, beneficiary.numeroPoliza)
      }

      setSmartDeleteData(null)
      setSmartDeleteDialogOpen(false)
    }
  }

  const handleSimpleDelete = () => {
    if (smartDeleteData) {
      const { beneficiary } = smartDeleteData
      const poliza = polizas.find((p) => p.numeroPoliza === beneficiary.numeroPoliza)
      const beneficiario = poliza?.beneficiarios?.find((b) => b.id === beneficiary.id)

      if (beneficiario) {
        markApiBeneficiarioForDeletion({
          id: beneficiario.id,
          numeroPoliza: beneficiary.numeroPoliza,
          tipoBeneficiario: "PRIMARIO",
          rut: beneficiario.rut,
          dv: beneficiario.dv,
          nombre: beneficiario.nombre,
          apellidoPaterno: beneficiario.apellidoPaterno,
          apellidoMaterno: beneficiario.apellidoMaterno,
          fechaNacimiento: beneficiario.fechaNacimiento,
          parentesco: typeof beneficiario.parentesco === "string" ? 0 : beneficiario.parentesco,
          email: "",
          region: 0,
          ciudad: 0,
          comuna: 0,
          direccion: "",
          casaDepto: "",
          celular: "",
          porcentaje: beneficiario.porcentaje,
        })
      }
      setDeletedApiBeneficiaries((prev) => new Set(prev).add(Number(beneficiary.id)))
      setSmartDeleteData(null)
      setHasChanges(hasAnyChanges())
    }
  }

  const handleRedistributeAndDelete = () => {
    if (smartDeleteData) {
      const { beneficiary, remainingBeneficiaries } = smartDeleteData
      const poliza = polizas.find((p) => p.numeroPoliza === beneficiary.numeroPoliza)
      const beneficiarioToDelete = poliza?.beneficiarios?.find((b) => b.id === beneficiary.id)

      if (beneficiarioToDelete) {
        markApiBeneficiarioForDeletion({
          id: beneficiarioToDelete.id,
          numeroPoliza: beneficiary.numeroPoliza,
          tipoBeneficiario: "PRIMARIO",
          rut: beneficiarioToDelete.rut,
          dv: beneficiarioToDelete.dv,
          nombre: beneficiarioToDelete.nombre,
          apellidoPaterno: beneficiarioToDelete.apellidoPaterno,
          apellidoMaterno: beneficiarioToDelete.apellidoMaterno,
          fechaNacimiento: beneficiarioToDelete.fechaNacimiento,
          parentesco: typeof beneficiarioToDelete.parentesco === "string" ? 0 : beneficiarioToDelete.parentesco,
          email: "",
          region: 0,
          ciudad: 0,
          comuna: 0,
          direccion: "",
          casaDepto: "",
          celular: "",
          porcentaje: beneficiarioToDelete.porcentaje,
        })

        const redistributedAmount = beneficiary.percentage / remainingBeneficiaries.length

        remainingBeneficiaries.forEach((remaining) => {
          const apiBeneficiario = poliza?.beneficiarios?.find((b) => b.id === remaining.id)

          if (apiBeneficiario) {
            const modified = getModifiedApiBeneficiario(apiBeneficiario.id)
            const currentData = modified || apiBeneficiario

            markApiBeneficiarioAsModified({
              id: apiBeneficiario.id,
              numeroPoliza: beneficiary.numeroPoliza,
              tipoBeneficiario: "PRIMARIO",
              rut: apiBeneficiario.rut,
              dv: apiBeneficiario.dv,
              nombre: apiBeneficiario.nombre,
              apellidoPaterno: apiBeneficiario.apellidoPaterno,
              apellidoMaterno: apiBeneficiario.apellidoMaterno,
              fechaNacimiento: apiBeneficiario.fechaNacimiento,
              parentesco: typeof apiBeneficiario.parentesco === "string" ? 0 : apiBeneficiario.parentesco,
              email: "",
              region: 0,
              ciudad: 0,
              comuna: 0,
              direccion: "",
              casaDepto: "",
              celular: "",
              porcentaje: Math.round((currentData.porcentaje + redistributedAmount) * 10) / 10,
            })
          } else {
            const addedBeneficiarios = beneficiariosByPoliza[beneficiary.numeroPoliza] || []
            const addedBeneficiario = addedBeneficiarios.find((b) => Number.parseInt(b.id) === remaining.id)

            if (addedBeneficiario) {
              updateBeneficiario(addedBeneficiario.id, {
                ...addedBeneficiario,
                porcentaje: Math.round((addedBeneficiario.porcentaje + redistributedAmount) * 10) / 10,
              })
            }
          }
        })

        setDeletedApiBeneficiaries((prev) => new Set(prev).add(Number(beneficiary.id)))
        loadBeneficiarios()
        setSmartDeleteData(null)
        setHasChanges(hasAnyChanges())

        setTimeout(() => {
          loadPolizas(getAuth()?.asegurado.rut || 0)
        }, 100)
      }
    }
  }

  const handleRestoreApiBeneficiary = (id: number) => {
    const poliza = polizas.find((p) => p.beneficiarios?.some((b) => b.id === id))
    if (!poliza) return

    const beneficiario = poliza.beneficiarios?.find((b) => b.id === id)
    if (!beneficiario) return

    const modified = getModifiedApiBeneficiario(beneficiario.id)
    const currentBeneficiario = modified || beneficiario
    const currentPercentage = currentBeneficiario.porcentaje

    // Get all beneficiaries for this policy
    const apiBeneficiarios = poliza.beneficiarios || []
    const addedBeneficiarios = beneficiariosByPoliza[poliza.numeroPoliza] || []

    // Get remaining beneficiaries (excluding the one being restored)
    const remainingApiBeneficiarios = apiBeneficiarios.filter((b) => b.id !== id && !deletedApiBeneficiaries.has(b.id))

    // Get modified versions if they exist
    const remainingWithModifications = remainingApiBeneficiarios.map((b) => {
      const modified = getModifiedApiBeneficiario(b.id)
      return modified || b
    })

    const allRemainingBeneficiaries = [
      ...remainingWithModifications.map((b) => ({
        id: b.id,
        type: "api" as const,
        percentage: b.porcentaje,
      })),
      ...addedBeneficiarios.map((b) => ({
        id: b.id,
        type: "added" as const,
        percentage: b.porcentaje,
      })),
    ]

    // If there are remaining beneficiaries, revert the redistribution
    if (allRemainingBeneficiaries.length > 0) {
      const redistributedAmount = roundPercentage(currentPercentage / allRemainingBeneficiaries.length)

      allRemainingBeneficiaries.forEach((remaining) => {
        if (remaining.type === "api") {
          const apiBeneficiario = poliza.beneficiarios?.find((b) => b.id === remaining.id)
          if (apiBeneficiario) {
            const modified = getModifiedApiBeneficiario(apiBeneficiario.id)
            const currentData = modified || apiBeneficiario

            // Subtract the redistributed amount to revert
            const newPercentage = roundPercentage(currentData.porcentaje - redistributedAmount)

            markApiBeneficiarioAsModified({
              id: apiBeneficiario.id,
              numeroPoliza: poliza.numeroPoliza,
              tipoBeneficiario: "PRIMARIO",
              rut: apiBeneficiario.rut,
              dv: apiBeneficiario.dv,
              nombre: apiBeneficiario.nombre,
              apellidoPaterno: apiBeneficiario.apellidoPaterno,
              apellidoMaterno: apiBeneficiario.apellidoMaterno,
              fechaNacimiento: apiBeneficiario.fechaNacimiento,
              parentesco: typeof apiBeneficiario.parentesco === "string" ? 0 : apiBeneficiario.parentesco,
              email: "",
              region: 0,
              ciudad: 0,
              comuna: 0,
              direccion: "",
              casaDepto: "",
              celular: "",
              porcentaje: newPercentage,
            })
          }
        } else {
          const addedBeneficiario = addedBeneficiarios.find((b) => b.id === remaining.id)
          if (addedBeneficiario) {
            // Subtract the redistributed amount to revert
            const newPercentage = roundPercentage(addedBeneficiario.porcentaje - redistributedAmount)

            updateBeneficiario(addedBeneficiario.id, {
              ...addedBeneficiario,
              porcentaje: newPercentage,
            })
          }
        }
      })
    }

    // Unmark from deletion
    unmarkApiBeneficiarioFromDeletion(id)
    setDeletedApiBeneficiaries((prev) => {
      const newSet = new Set(prev)
      newSet.delete(id)
      return newSet
    })

    loadBeneficiarios()
    setHasChanges(hasAnyChanges())

    // Reload polizas to show updated percentages
    setTimeout(() => {
      if (asegurado) {
        loadPolizas(asegurado.rut)
      }
    }, 100)
  }

  const handleViewHistory = () => {
    router.push("/historial")
  }

  const handleGoToSummary = () => {
    router.push("/resumen")
  }

  const handleLogout = () => {
    const { clearAuth } = useAuthStore.getState()
    const { clearCache } = usePolizasCacheStore.getState()
    const { clearBeneficiarios } = useBeneficiariosStore.getState()

    clearAuth()
    clearCache()
    clearBeneficiarios()

    router.push("/")
  }

  const hasBeneficiarios = Object.keys(beneficiariosByPoliza).length > 0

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

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen flex-col">
        <Navbar onLogoutClick={handleLogout} />
        <main className="flex-1 bg-gradient-to-br from-[var(--color-dove)] to-[var(--color-z-white)] px-4 py-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-[var(--color-z-blue)]">Mis Pólizas</h1>
              <p className="mt-2 text-muted-foreground">Gestiona los beneficiarios de tus pólizas activas</p>

              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  onClick={handleViewHistory}
                  size="lg"
                  variant="outline"
                  className="gap-2 border-2 border-[var(--color-z-blue)] text-[var(--color-z-blue)] hover:bg-[var(--color-z-blue)]/5 font-semibold transition-colors bg-white shadow-sm"
                >
                  <History className="h-5 w-5" />
                  Ver Historial
                </Button>

                {mounted && hasChanges && (
                  <Button
                    onClick={handleGoToSummary}
                    size="lg"
                    className="gap-2 bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)] text-white font-semibold shadow-sm transition-colors"
                  >
                    <FileCheck className="h-5 w-5" />
                    Ir al Resumen
                  </Button>
                )}
              </div>
            </div>

            {error && !loading && (
              <Alert className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {loading ? (
              <div className="rounded-lg border bg-card p-8 text-center">
                <p className="text-muted-foreground">Cargando pólizas...</p>
              </div>
            ) : polizas.length > 0 ? (
              <>
                {/* Desktop View */}
                <div className="hidden space-y-6 md:block">
                  {polizas.map((poliza) => {
                    const beneficiarios = beneficiariosByPoliza[poliza.numeroPoliza] || []
                    const existingBeneficiarios = poliza.beneficiarios || []
                    const totalBeneficiarios = beneficiarios.length + existingBeneficiarios.length
                    const apiBeneficiarios = poliza.beneficiarios || []
                    const totalPercentage = getTotalPercentageByPoliza(poliza.numeroPoliza, apiBeneficiarios)
                    const actions = getActionsForPoliza(poliza.numeroPoliza)
                    const hasActions =
                      actions.added.length > 0 || actions.modified.length > 0 || actions.deleted.length > 0
                    const canReplicate =
                      isComplete(totalPercentage) &&
                      hasActions &&
                      polizas.length > 1 &&
                      firstCompletedPoliza === poliza.numeroPoliza

                    return (
                      <div key={poliza.id} className="overflow-hidden rounded-lg border bg-card shadow-sm">
                        <div className="border-b bg-[var(--color-light-blue)]/10 p-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 grid grid-cols-3 gap-6">
                              <div>
                                <p className="text-xs font-medium text-muted-foreground mb-1">N° Póliza</p>
                                <p className="text-xl font-bold text-[var(--color-z-blue)]">{poliza.numeroPoliza}</p>
                              </div>
                              <div>
                                <p className="text-xs font-medium text-muted-foreground mb-1">Plan</p>
                                <p className="font-semibold">{poliza.nombrePlan}</p>
                                <p className="text-xs text-muted-foreground">{poliza.codigoPlan}</p>
                              </div>
                              <div>
                                <p className="text-xs font-medium text-muted-foreground mb-1">Beneficiarios</p>
                                <div className="flex items-center gap-2">
                                  <Badge variant={totalBeneficiarios > 0 ? "default" : "secondary"} className="text-sm">
                                    {totalBeneficiarios} Total
                                  </Badge>
                                  {isComplete(totalPercentage) && <Badge className="text-xs bg-green-600">100%</Badge>}
                                </div>
                              </div>
                            </div>
                            <Button
                              onClick={() => handleAddBeneficiary(poliza.numeroPoliza)}
                              size="sm"
                              className="gap-2 bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]"
                            >
                              <Plus className="h-4 w-4" />
                              Agregar
                            </Button>
                          </div>

                          {canReplicate && (
                            <div className="mt-4 p-4 rounded-lg bg-[var(--color-z-blue)]/5 border border-[var(--color-z-blue)]/20">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Copy className="h-5 w-5 text-[var(--color-z-blue)]" />
                                  <div>
                                    <Label
                                      htmlFor={`replicate-${poliza.numeroPoliza}`}
                                      className="text-sm font-semibold text-[var(--color-z-blue)] cursor-pointer"
                                    >
                                      Replicar cambios a otras pólizas
                                    </Label>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      Aplicar las mismas modificaciones a las {polizas.length - 1} pólizas restantes
                                    </p>
                                  </div>
                                </div>
                                <Switch
                                  id={`replicate-${poliza.numeroPoliza}`}
                                  checked={replicationEnabled[poliza.numeroPoliza] || false}
                                  onCheckedChange={(checked) => handleReplicationToggle(poliza.numeroPoliza, checked)}
                                />
                              </div>
                            </div>
                          )}

                          {/* Beneficiarios Section */}
                          {totalBeneficiarios > 0 && (
                            <div className="mt-6">
                              <div className="grid gap-6 md:grid-cols-2">
                                {existingBeneficiarios.length > 0 && (
                                  <div className="space-y-3">
                                    <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-sky-blue)]/30">
                                      <CheckCircle className="h-5 w-5 text-[var(--color-sky-blue)]" />
                                      <h4 className="font-semibold text-[var(--color-z-blue)]">
                                        Beneficiarios Registrados
                                      </h4>
                                      <Badge variant="secondary" className="text-xs ml-auto">
                                        {existingBeneficiarios.length}
                                      </Badge>
                                    </div>
                                    <div className="space-y-2">
                                      {existingBeneficiarios.map((beneficiario) => {
                                        const modified = getModifiedApiBeneficiario(beneficiario.id)
                                        const displayData = modified || beneficiario
                                        const isModified = !!modified
                                        const isDeleted = deletedApiBeneficiaries.has(beneficiario.id)

                                        return (
                                          <div
                                            key={`existing-${beneficiario.id}`}
                                            className={`rounded-lg border-2 p-4 ${
                                              isDeleted
                                                ? "border-red-400/60 bg-red-50/50"
                                                : isModified
                                                  ? "border-amber-500/60 bg-amber-50/50"
                                                  : "border-[var(--color-sky-blue)]/40 bg-[var(--color-sky-blue)]/5"
                                            }`}
                                          >
                                            <div className="flex items-start justify-between mb-2">
                                              <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                  <p
                                                    className={`font-semibold text-[var(--color-z-blue)] ${isDeleted ? "line-through opacity-60" : ""}`}
                                                  >
                                                    {displayData.nombre} {displayData.apellidoPaterno}{" "}
                                                    {displayData.apellidoMaterno}
                                                  </p>
                                                  {isDeleted ? (
                                                    <Badge
                                                      variant="outline"
                                                      className="text-xs bg-red-100 text-red-700 border-red-300"
                                                    >
                                                      Pendiente de eliminación
                                                    </Badge>
                                                  ) : isModified ? (
                                                    <Badge
                                                      variant="outline"
                                                      className="text-xs bg-amber-100 text-amber-700 border-amber-300"
                                                    >
                                                      Modificado
                                                    </Badge>
                                                  ) : null}
                                                </div>
                                                <div className="flex items-center gap-2 mt-1">
                                                  <Badge variant="outline" className="text-xs bg-white/80">
                                                    {typeof displayData.parentesco === "string"
                                                      ? displayData.parentesco
                                                      : getParentescoLabel(displayData.parentesco)}
                                                  </Badge>
                                                  <Badge
                                                    variant="default"
                                                    className="text-xs bg-[var(--color-z-blue)] flex items-center gap-1"
                                                  >
                                                    <Percent className="h-3 w-3" />
                                                    {displayData.porcentaje}%
                                                  </Badge>
                                                </div>
                                              </div>
                                              <div className="flex gap-1">
                                                {isDeleted ? (
                                                  <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleRestoreApiBeneficiary(beneficiario.id)}
                                                    className="h-8 px-3 text-green-600 hover:bg-green-50 hover:text-green-700 gap-1"
                                                    title="Deshacer eliminación"
                                                  >
                                                    <Undo2 className="h-4 w-4" />
                                                    <span className="text-xs">Deshacer</span>
                                                  </Button>
                                                ) : (
                                                  <>
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={() =>
                                                        handleEditApiBeneficiary(poliza.numeroPoliza, beneficiario)
                                                      }
                                                      className="h-8 w-8 p-0 text-[var(--color-z-blue)] hover:bg-[var(--color-z-blue)]/10"
                                                      title="Editar beneficiario"
                                                    >
                                                      <Edit className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={() =>
                                                        handleDeleteApiBeneficiary(
                                                          beneficiario.id,
                                                          beneficiario.rut,
                                                          poliza.numeroPoliza,
                                                          `${beneficiario.nombre} ${beneficiario.apellidoPaterno}`,
                                                        )
                                                      }
                                                      className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                                                      title="Eliminar beneficiario"
                                                    >
                                                      <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                  </>
                                                )}
                                              </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 text-sm mt-2">
                                              <div>
                                                <span className="text-muted-foreground">RUT:</span>{" "}
                                                <span className="font-medium">
                                                  {displayData.rut}-{displayData.dv}
                                                </span>
                                              </div>
                                              <div>
                                                <span className="text-muted-foreground">F. Nacimiento:</span>{" "}
                                                <span className="font-medium">
                                                  {new Date(displayData.fechaNacimiento).toLocaleDateString("es-CL")}
                                                </span>
                                              </div>
                                            </div>
                                          </div>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )}

                                {beneficiarios.length > 0 && (
                                  <div className="space-y-3">
                                    <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-z-blue)]/30">
                                      <UserPlus className="h-5 w-5 text-[var(--color-z-blue)]" />
                                      <h4 className="font-semibold text-[var(--color-z-blue)]">
                                        Beneficiarios Agregados
                                      </h4>
                                      <Badge variant="default" className="text-xs ml-auto">
                                        {beneficiarios.length}
                                      </Badge>
                                    </div>
                                    <div className="space-y-2">
                                      {beneficiarios.map((beneficiario) => (
                                        <div
                                          key={beneficiario.id}
                                          className="rounded-lg border-2 border-[var(--color-z-blue)]/30 bg-white p-4"
                                        >
                                          <div className="flex items-start justify-between mb-2">
                                            <div className="flex-1">
                                              <p className="font-semibold text-[var(--color-z-blue)]">
                                                {beneficiario.nombre} {beneficiario.apellidoPaterno}{" "}
                                                {beneficiario.apellidoMaterno}
                                              </p>
                                              <div className="flex items-center gap-2 mt-1">
                                                <Badge variant="outline" className="text-xs">
                                                  {beneficiario.tipoBeneficiario}
                                                </Badge>
                                                <Badge
                                                  variant="default"
                                                  className="text-xs bg-[var(--color-z-blue)] flex items-center gap-1"
                                                >
                                                  <Percent className="h-3 w-3" />
                                                  {beneficiario.porcentaje}%
                                                </Badge>
                                              </div>
                                            </div>
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              onClick={() =>
                                                handleDeleteBeneficiary(
                                                  beneficiario.id,
                                                  `${beneficiario.nombre} ${beneficiario.apellidoPaterno}`,
                                                )
                                              }
                                              className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2 text-sm mt-2">
                                            <div>
                                              <span className="text-muted-foreground">RUT:</span>{" "}
                                              <span className="font-medium">
                                                {beneficiario.rut}-{beneficiario.dv}
                                              </span>
                                            </div>
                                            <div>
                                              <span className="text-muted-foreground">Parentesco:</span>{" "}
                                              <span className="font-medium">
                                                {getParentescoLabel(beneficiario.parentesco)}
                                              </span>
                                            </div>
                                            <div className="col-span-2">
                                              <span className="text-muted-foreground">Email:</span>{" "}
                                              <span className="font-medium">{beneficiario.email}</span>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {totalBeneficiarios === 0 && (
                            <div className="mt-6 text-center">
                              <p className="text-sm text-muted-foreground">
                                No hay beneficiarios registrados. Haz clic en "Agregar" para comenzar.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Mobile View */}
                <div className="space-y-4 md:hidden">
                  {polizas.map((poliza) => {
                    const beneficiarios = beneficiariosByPoliza[poliza.numeroPoliza] || []
                    const existingBeneficiarios = poliza.beneficiarios || []
                    const totalBeneficiarios = beneficiarios.length + existingBeneficiarios.length
                    const apiBeneficiarios = poliza.beneficiarios || []
                    const totalPercentage = getTotalPercentageByPoliza(poliza.numeroPoliza, apiBeneficiarios)
                    const actions = getActionsForPoliza(poliza.numeroPoliza)
                    const hasActions =
                      actions.added.length > 0 || actions.modified.length > 0 || actions.deleted.length > 0
                    const canReplicate =
                      isComplete(totalPercentage) &&
                      hasActions &&
                      polizas.length > 1 &&
                      firstCompletedPoliza === poliza.numeroPoliza

                    return (
                      <div key={poliza.id} className="rounded-lg border bg-card shadow-sm">
                        <div className="border-b bg-[var(--color-light-blue)]/10 p-4">
                          <div className="mb-3 flex items-start justify-between">
                            <div>
                              <p className="text-xs font-medium text-muted-foreground">Póliza N°</p>
                              <p className="text-lg font-bold text-[var(--color-z-blue)]">{poliza.numeroPoliza}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={totalBeneficiarios > 0 ? "default" : "secondary"} className="text-sm">
                                {totalBeneficiarios} Benef.
                              </Badge>
                              {isComplete(totalPercentage) && <Badge className="text-xs bg-green-600">100%</Badge>}
                            </div>
                          </div>

                          <div className="space-y-2 text-sm">
                            <div>
                              <p className="text-xs font-medium text-muted-foreground">Plan</p>
                              <p className="font-medium">{poliza.nombrePlan}</p>
                              <p className="text-xs text-muted-foreground">{poliza.codigoPlan}</p>
                            </div>
                          </div>

                          <Button
                            onClick={() => handleAddBeneficiary(poliza.numeroPoliza)}
                            className="mt-3 w-full gap-2 bg-[var(--color-z-blue)] hover:bg-[var(--color-z-blue-dark)]"
                          >
                            <Plus className="h-4 w-4" />
                            Agregar Beneficiario
                          </Button>

                          {canReplicate && (
                            <div className="mt-3 p-3 rounded-lg bg-[var(--color-z-blue)]/5 border border-[var(--color-z-blue)]/20">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-start gap-2 flex-1">
                                  <Copy className="h-4 w-4 text-[var(--color-z-blue)] mt-0.5 flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <Label
                                      htmlFor={`replicate-mobile-${poliza.numeroPoliza}`}
                                      className="text-xs font-semibold text-[var(--color-z-blue)] cursor-pointer block"
                                    >
                                      Replicar a otras pólizas
                                    </Label>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      Aplicar a {polizas.length - 1} pólizas
                                    </p>
                                  </div>
                                </div>
                                <Switch
                                  id={`replicate-mobile-${poliza.numeroPoliza}`}
                                  checked={replicationEnabled[poliza.numeroPoliza] || false}
                                  onCheckedChange={(checked) => handleReplicationToggle(poliza.numeroPoliza, checked)}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {totalBeneficiarios > 0 && (
                          <div className="p-4 space-y-4">
                            {existingBeneficiarios.length > 0 && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-sky-blue)]/30">
                                  <CheckCircle className="h-4 w-4 text-[var(--color-sky-blue)]" />
                                  <h5 className="text-sm font-semibold text-[var(--color-z-blue)]">
                                    Registrados ({existingBeneficiarios.length})
                                  </h5>
                                </div>
                                {existingBeneficiarios.map((beneficiario) => {
                                  const modified = getModifiedApiBeneficiario(beneficiario.id)
                                  const displayData = modified || beneficiario
                                  const isModified = !!modified
                                  const isDeleted = deletedApiBeneficiaries.has(beneficiario.id)

                                  return (
                                    <div
                                      key={`existing-mobile-${beneficiario.id}`}
                                      className={`rounded-lg border-2 p-3 ${
                                        isDeleted
                                          ? "border-red-400/60 bg-red-50/50"
                                          : isModified
                                            ? "border-amber-500/60 bg-amber-50/50"
                                            : "border-[var(--color-sky-blue)]/40 bg-[var(--color-sky-blue)]/5"
                                      }`}
                                    >
                                      <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1">
                                          <p
                                            className={`font-semibold text-sm text-[var(--color-z-blue)] ${isDeleted ? "line-through opacity-60" : ""}`}
                                          >
                                            {displayData.nombre} {displayData.apellidoPaterno}
                                          </p>
                                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                                            <Badge variant="outline" className="text-xs bg-white/80">
                                              {typeof displayData.parentesco === "string"
                                                ? displayData.parentesco
                                                : getParentescoLabel(displayData.parentesco)}
                                            </Badge>
                                            <Badge
                                              variant="default"
                                              className="text-xs bg-[var(--color-z-blue)] flex items-center gap-1"
                                            >
                                              <Percent className="h-3 w-3" />
                                              {displayData.porcentaje}%
                                            </Badge>
                                            {isDeleted ? (
                                              <Badge variant="outline" className="text-xs bg-red-100 text-red-700">
                                                Eliminado
                                              </Badge>
                                            ) : isModified ? (
                                              <Badge variant="outline" className="text-xs bg-amber-100 text-amber-700">
                                                Modificado
                                              </Badge>
                                            ) : null}
                                          </div>
                                        </div>
                                        <div className="flex gap-1">
                                          {isDeleted ? (
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => handleRestoreApiBeneficiary(beneficiario.id)}
                                              className="h-8 px-2 text-green-600 hover:bg-green-50"
                                              title="Deshacer"
                                            >
                                              <Undo2 className="h-3 w-3" />
                                            </Button>
                                          ) : (
                                            <>
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                  handleEditApiBeneficiary(poliza.numeroPoliza, beneficiario)
                                                }
                                                className="h-8 w-8 p-0 text-[var(--color-z-blue)] hover:bg-[var(--color-z-blue)]/10"
                                              >
                                                <Edit className="h-3 w-3" />
                                              </Button>
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                  handleDeleteApiBeneficiary(
                                                    beneficiario.id,
                                                    beneficiario.rut,
                                                    poliza.numeroPoliza,
                                                    `${beneficiario.nombre} ${beneficiario.apellidoPaterno}`,
                                                  )
                                                }
                                                className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </Button>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                      <div className="space-y-1 text-xs">
                                        <p>
                                          <span className="text-muted-foreground">RUT:</span>{" "}
                                          <span className="font-medium">
                                            {displayData.rut}-{displayData.dv}
                                          </span>
                                        </p>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}

                            {beneficiarios.length > 0 && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 pb-2 border-b border-[var(--color-z-blue)]/30">
                                  <UserPlus className="h-4 w-4 text-[var(--color-z-blue)]" />
                                  <h5 className="text-sm font-semibold text-[var(--color-z-blue)]">
                                    Agregados ({beneficiarios.length})
                                  </h5>
                                </div>
                                {beneficiarios.map((beneficiario) => (
                                  <div
                                    key={beneficiario.id}
                                    className="rounded-lg border-2 border-[var(--color-z-blue)]/30 bg-white p-3"
                                  >
                                    <div className="flex items-start justify-between mb-2">
                                      <div className="flex-1">
                                        <p className="font-semibold text-sm text-[var(--color-z-blue)]">
                                          {beneficiario.nombre} {beneficiario.apellidoPaterno}
                                        </p>
                                        <div className="flex items-center gap-1 mt-1">
                                          <Badge variant="outline" className="text-xs">
                                            {beneficiario.tipoBeneficiario}
                                          </Badge>
                                          <Badge
                                            variant="default"
                                            className="text-xs bg-[var(--color-z-blue)] flex items-center gap-1"
                                          >
                                            <Percent className="h-3 w-3" />
                                            {beneficiario.porcentaje}%
                                          </Badge>
                                        </div>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() =>
                                          handleDeleteBeneficiary(
                                            beneficiario.id,
                                            `${beneficiario.nombre} ${beneficiario.apellidoPaterno}`,
                                          )
                                        }
                                        className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                    <div className="space-y-1 text-xs">
                                      <p>
                                        <span className="text-muted-foreground">RUT:</span>{" "}
                                        <span className="font-medium">
                                          {beneficiario.rut}-{beneficiario.dv}
                                        </span>
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : null}
          </div>
        </main>
        <Footer />

        {selectedPoliza && (
          <BeneficiarioModal
            open={modalOpen}
            onOpenChange={setModalOpen}
            numeroPoliza={selectedPoliza}
            onSuccess={handleBeneficiaryAdded}
            editMode={editMode}
            existingBeneficiario={beneficiaryToEdit || undefined}
            apiBeneficiarios={polizas.find((p) => p.numeroPoliza === selectedPoliza)?.beneficiarios || []}
          />
        )}

        {deleteDialogOpen && (
          <DeleteConfirmationDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
            onConfirm={confirmDelete}
            beneficiaryName={beneficiaryToDelete?.name || ""}
          />
        )}

        {apiDeleteDialogOpen && (
          <DeleteConfirmationDialog
            open={apiDeleteDialogOpen}
            onOpenChange={setApiDeleteDialogOpen}
            onConfirm={confirmApiDelete}
            beneficiaryName={apiBeneficiaryToDelete?.name || ""}
          />
        )}

        {smartDeleteDialogOpen && smartDeleteData && (
          <SmartDeleteDialog
            open={smartDeleteDialogOpen}
            onOpenChange={setSmartDeleteDialogOpen}
            onConfirm={handleConfirmSmartDelete}
            beneficiaryName={smartDeleteData.beneficiary.name}
            beneficiaryPercentage={smartDeleteData.beneficiary.percentage}
            remainingBeneficiaries={smartDeleteData.remainingBeneficiaries}
            totalAfterDeletion={smartDeleteData.totalAfterDeletion}
          />
        )}
      </div>
    </ProtectedRoute>
  )
}
