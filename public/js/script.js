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
