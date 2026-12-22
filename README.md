# Ambrosia Infotech

The site runs as static HTML, CSS, and JavaScript.

## Project brief

The `action` on `.brief-form` in `index.html` points to the team's Formspree Project Brief form. The form's email action in Formspree sends notifications to `info@ambrosiainfotech.in`.

The page sends a POST with the visitor's name, email, organisation, service, project description, and subject. Use an endpoint that allows requests from the published site's origin and returns JSON without redirecting. The form accepts an HTTP success response with `ok: true`, `success: true`, or Formspree's `next` field. The visitor's `email` field can be used as the reply address.

When the form has no action, the existing email-draft and copy options are available. The form action is public. Keep account credentials and API keys out of the website and repository.
