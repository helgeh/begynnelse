import { defineStore } from 'pinia'
import { ref, shallowRef, computed, inject } from 'vue'

import { addAuthHeader } from '../plugins/service.js'

async function authFetch(url) {
  const res = await fetch(url, addAuthHeader())
  if (res.status === 401) {
    throw new SessionExpiredError()
  }
  if (!res.ok) {
    throw new Error(`${url} failed (${res.status})`)
  }
  return res
}

class SessionExpiredError extends Error {
  constructor() { super('Session expired'); }
}

export const useBoscoStore = defineStore('bosco', () => {
  const service = inject('service')
  const sections = ref([])
  const imageUrls = ref({})
  const videoUrls = ref({})

  function destroyImages(argument) {
    Object.keys(imageUrls.value).forEach(key => {
      imageUrls.value[key].forEach((item) => {
        URL.revokeObjectURL(item.largeURL)
        URL.revokeObjectURL(item.thumbnailURL)
      })
      imageUrls.value[key].length = 0
    })
    sections.value = []
  }

  function destroyVideos(argument) {
    Object.keys(videoUrls.value).forEach(key => {
      videoUrls.value[key].forEach((item) => {
        URL.revokeObjectURL(item.largeURL)
        URL.revokeObjectURL(item.thumbnailURL)
      })
      videoUrls.value[key].length = 0
    })
    sections.value = []
  }

  async function fetchImages() {
    let tot = 0
    const response = await service.getImgList()
    sections.value = response.folders
    for (let i = 0; i < sections.value.length; i++) {
      const files = await service.getImgContents(response.folders[i])
      imageUrls.value[sections.value[i]] = []
      for (let j = 0; j < files.length; j++) {
        const url = await loadImage(files[j].value)
        files[j].thumbnailURL = url
        files[j].largeURL = url
        imageUrls.value[sections.value[i]].push(files[j])
      }
      tot += files.length
    }
    // sequence = randomSequence(tot)
  }

  async function loadImage(url) {
    try {
      const res = await authFetch(url)
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      return objectUrl
    } catch (err) {
      if (err instanceof SessionExpiredError) handleSessionExpired()
      else console.error(err)
    }
  }

  async function fetchVideos() {
    let tot = 0
    // const response = await service.getVidList()
    sections.value = ['a'] // response.folders
    for (let i = 0; i < sections.value.length; i++) {
      // const files = await service.getVidContents(response[i])
      const files = await service.getVidList()
      videoUrls.value[sections.value[i]] = []
      for (let j = 0; j < files.length; j++) {
        // const url = await loadVideo(files[j].value)
        // files[j].thumbnailURL = url
        // files[j].largeURL = url
        videoUrls.value[sections.value[i]].push(files[j])
      }
      tot += files.length
    }
  }

  async function loadVideo(url) {
    try {
      const res = await authFetch(url)
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      return objectUrl
    } catch (err) {
      if (err instanceof SessionExpiredError) handleSessionExpired()
      else console.error(err)
    }
  }

  return {
    fetchImages,
    fetchVideos,
    loadVideo,
    destroyImages,
    destroyVideos,
    sections,
    images: computed(() => imageUrls.value),
    videos: computed(() => videoUrls.value),
  }
})
