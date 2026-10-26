// Example starter JavaScript for disabling form submissions if there are invalid fields
(() => {
  'use strict'

  // Fetch all the forms we want to apply custom Bootstrap validation styles to
  const forms = document.querySelectorAll('.needs-validation')

  // Loop over them and prevent submission
  Array.from(forms).forEach(form => {
    form.addEventListener('submit', event => {
      if (!form.checkValidity()) {
        event.preventDefault()
        event.stopPropagation()
      }

      form.classList.add('was-validated')
    }, false)
  })
})();

// "Display total after taxes" switch on the listings page (remembered across pages)
(() => {
  const taxSwitch = document.getElementById('flexSwitchCheckDefault')
  if (!taxSwitch) return

  const apply = (show) => document.body.classList.toggle('show-tax', show)
  taxSwitch.checked = localStorage.getItem('showTax') === 'true'
  apply(taxSwitch.checked)

  taxSwitch.addEventListener('change', () => {
    apply(taxSwitch.checked)
    localStorage.setItem('showTax', taxSwitch.checked)
  })
})();


// Review form: a star rating must be chosen before submitting
(() => {
  const form = document.getElementById('review-form')
  if (!form) return

  const feedback = document.getElementById('rating-feedback')
  form.addEventListener('submit', event => {
    const chosen = form.querySelector('input[name="review[rating]"]:checked')
    const missing = !chosen || chosen.value === ''
    feedback.classList.toggle('d-block', missing)
    if (missing) event.preventDefault()
  })
  form.addEventListener('change', () => feedback.classList.remove('d-block'))
})();


// Listings toolbar: apply a new sort straight away, and leave empty price boxes out of the URL
(() => {
  const toolbar = document.getElementById('listings-toolbar')
  if (!toolbar) return

  toolbar.addEventListener('submit', () => {
    for (const input of toolbar.querySelectorAll('input[type="number"], select')) {
      if (input.value === '') input.disabled = true
    }
  })
  toolbar.querySelector('#sort').addEventListener('change', () => toolbar.requestSubmit())
  // pages restored with the Back button keep their state, so re-enable the boxes
  window.addEventListener('pageshow', () => {
    for (const input of toolbar.querySelectorAll(':disabled')) input.disabled = false
  })
})();


// Image inputs with data-preview="<img id>": show the chosen file before uploading
(() => {
  for (const input of document.querySelectorAll('input[type="file"][data-preview]')) {
    const preview = document.getElementById(input.dataset.preview)
    if (!preview) continue
    const original = { src: preview.getAttribute('src'), hidden: preview.classList.contains('d-none') }

    input.addEventListener('change', () => {
      if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl)
      const file = input.files[0]
      if (file && file.type.startsWith('image/')) {
        preview.dataset.objectUrl = URL.createObjectURL(file)
        preview.src = preview.dataset.objectUrl
        preview.classList.remove('d-none')
      } else {
        // nothing chosen: go back to the current image (edit page) or hide the preview (new page)
        delete preview.dataset.objectUrl
        if (original.src) preview.src = original.src
        else preview.removeAttribute('src')
        preview.classList.toggle('d-none', original.hidden)
      }
    })
  }
})();
