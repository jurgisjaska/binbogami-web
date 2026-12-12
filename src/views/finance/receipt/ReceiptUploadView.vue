<script setup>
import CardHeader from '@/components/card/CardHeader.vue'
import ReceiptUploadForm from '@/components/receipt/ReceiptUploadForm.vue'
import { inject, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

const receiptApi = inject('receiptApi')
const router = useRouter()

const submitting = ref(false)
const uploadProgress = ref(null)
const submitError = ref(null)

const onSubmit = async ({ file, processor }) => {
  submitting.value = true
  uploadProgress.value = null
  submitError.value = null

  const formData = new FormData()
  formData.append('file', file)
  formData.append('processor', processor)

  try {
    const response = await receiptApi.post('/v1/receipts', formData, {
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          uploadProgress.value = Math.min(
            100,
            Math.round((progressEvent.loaded * 100) / progressEvent.total)
          )
        }
      }
    })

    const created = response.data?.data ?? response.data
    const fileName = created?.fileName || file.name

    await router.push({
      name: 'receipts',
      state: {
        notice: `Receipt "${fileName}" uploaded and queued for processing.`
      }
    })
  } catch (e) {
    submitError.value = e.response?.data?.message || 'Failed to upload receipt.'
  } finally {
    submitting.value = false
    uploadProgress.value = null
  }
}

const onCancel = () => {
  router.push({ name: 'receipts' })
}
</script>

<template>
  <div class="receipt-upload-view">
    <div class="card">
      <CardHeader
        title="Upload Receipt"
        subtitle="Upload a receipt image or PDF to extract text via OCR or AI"
      >
        <RouterLink :to="{ name: 'receipts' }" class="btn">
          <i class="fa-solid fa-arrow-left me-2" aria-hidden="true"></i> Back
        </RouterLink>
      </CardHeader>

      <div class="card-body">
        <ReceiptUploadForm
          :submitting="submitting"
          :upload-progress="uploadProgress"
          :error="submitError"
          @submit="onSubmit"
          @cancel="onCancel"
        />
      </div>
    </div>
  </div>
</template>
