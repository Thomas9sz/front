"use client"

import { useEffect, useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft, Plus, Trash2, CheckCircle2 } from "lucide-react"
import { getAuth } from "@/lib/auth"
import { BeneficiarioForm } from "@/components/beneficiario-form"
import { getBeneficiariosByPoliza, deleteBeneficiario, type BeneficiarioLocal } from "@/lib/beneficiarios-storage"

function BeneficiariosContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const polizaNumber = searchParams.get("poliza")

  const [beneficiarios, setBeneficiarios] = useState<BeneficiarioLocal[]>([])
  const [showForm, setShowForm] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const auth = getAuth()
    if (!auth) {
      router.push("/login")
      return
    }

    if (!polizaNumber) {
      router.push("/polizas")
      return
    }

    loadBeneficiarios()
  }, [router, polizaNumber])

  const loadBeneficiarios = () => {
    if (!polizaNumber) return
    const loaded = getBeneficiariosByPoliza(Number.parseInt(polizaNumber))
    setBeneficiarios(loaded)
  }

  const handleDelete = (id: string) => {
    deleteBeneficiario(id)
    loadBeneficiarios()
  }

  const handleFormSuccess = () => {
    setShowForm(false)
    setSuccess(true)
    loadBeneficiarios()
    setTimeout(() => setSuccess(false), 3000)
  }

  const handleContinue = () => {
    router.push("/resumen")
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 bg-gradient-to-br from-[var(--color-dove)] to-[var(--color-z-white)] px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6">
            <Button variant="ghost" onClick={() => router.push("/polizas")} className="mb-4 gap-2">
              <ArrowLeft className="h-4 w-4" />
              Volver a Pólizas
            </Button>
            <h1 className="text-3xl font-bold text-[var(--color-z-blue)]">Agregar Beneficiarios</h1>
            <p className="mt-2 text-muted-foreground">Póliza N° {polizaNumber}</p>
          </div>

          {success && (
            <Alert className="mb-6 border-green-500 bg-green-50 text-green-900">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription>Beneficiario agregado exitosamente</AlertDescription>
            </Alert>
          )}

          {beneficiarios.length > 0 && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Beneficiarios Agregados ({beneficiarios.length})</CardTitle>
                <CardDescription>Lista de beneficiarios para esta póliza</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {beneficiarios.map((beneficiario) => (
                    <div
                      key={beneficiario.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-card p-4"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-foreground">
                          {beneficiario.nombre} {beneficiario.apellidoPaterno} {beneficiario.apellidoMaterno}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          RUT: {beneficiario.rut}-{beneficiario.dv} • {beneficiario.email}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Tipo: {beneficiario.tipoBeneficiario} • Porcentaje: {beneficiario.porcentaje}%
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(beneficiario.id)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {!showForm ? (
            <div className="flex gap-4">
              <Button
                onClick={() => setShowForm(true)}
                className="gap-2 bg-[var(--color-z-blue)] hover:bg-[var(--color-dark-blue)]"
              >
                <Plus className="h-4 w-4" />
                Agregar Beneficiario
              </Button>
              {beneficiarios.length > 0 && (
                <Button onClick={handleContinue} variant="outline" className="bg-transparent">
                  Continuar al Resumen
                </Button>
              )}
            </div>
          ) : (
            <BeneficiarioForm
              numeroPoliza={Number.parseInt(polizaNumber || "0")}
              onSuccess={handleFormSuccess}
              onCancel={() => setShowForm(false)}
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default function BeneficiariosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--color-z-blue)] border-t-transparent" />
        </div>
      }
    >
      <BeneficiariosContent />
    </Suspense>
  )
}
