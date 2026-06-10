# edunet
# Laravel Form Builder Assessment

## Overview

This project is a drag-and-drop Form Builder developed using Laravel.

The application allows users to:

* Create forms visually using drag and drop.
* Add multiple field types.
* Configure field properties.
* Reorder fields.
* Duplicate or remove fields.
* Generate JSON schema output.

---

## Features

### Form Metadata

* Form Title (max 200 characters)
* Live character counter
* Form Submission URL display

### Form Builder

Supported field types:

* Text
* Textarea
* Number
* Email
* Phone
* Dropdown
* Radio
* Checkbox
* Date
* File Upload
* etc etc..

### Field Operations

* Drag field from palette to canvas
* Reorder fields using drag and drop
* Edit field properties
* Duplicate field
* Delete field

### Field Configuration

Supported properties:

* Label
* Placeholder
* Required
* CSS Class
* Default Value
* Min Length
* Max Length
* Dropdown Options
* Radio Options
* Checkbox Options

### Output

* JSON schema generation on Next button click

---

## Technology Stack

* PHP 8.x
* Laravel
* JavaScript (Vanilla JS)
* Bootstrap
* Font Awesome
* HTML5 Drag & Drop API

---

## Drag & Drop Library Choice

### Approach Used
The Form Builder uses a custom drag-and-drop implementation built with the native HTML5 Drag & Drop API and Vanilla JavaScript.
Key events used:
* dragstart
* dragover
* dragleave
* drop

### Libraries Used
Font Awesome
Used for:

* Edit field action
* Duplicate field action
* Delete field action
* UI enhancements

**Reason for choosing:**

* Lightweight CDN integration
* Consistent icon design
* Industry-standard icon library

**Form Builder**

The application includes a custom-built Form Builder module that supports:

* Drag-and-drop field placement
* Field reordering
* Field configuration
* Dynamic option management
* Real-time preview updates
* JSON schema generation

## Setup Instructions

### Clone Repository

```bash
git clone <repository-url>
cd <project-folder>
```

### Install Dependencies

```bash
composer install
```

### Environment Configuration

```bash
cp .env.example .env
```

Generate application key:

```bash
php artisan key:generate
```

### Run Application

```bash
php artisan serve
```

Open:

```text
http://127.0.0.1:8000
```

No additional configuration is required.

---

## Assumptions Made

1. Settings tab is present for UI completeness but only Form Editor functionality is implemented as required.
2. Form schema is generated on the client side.
3. JSON output is displayed/generated through the Next button.
4. Database persistence was not required by the assessment specification.
5. Validation rules are represented within field configuration metadata.
6. Drag-and-drop functionality is limited to the Form Editor section.

---

## Sample JSON Output

```json
{
  "title": "LMS",
  "submissionUrl": "http://127.0.0.1:8000/form/submit",
  "createdAt": "2026-06-10T13:28:30.211Z",
  "fields": [
    {
      "id": "f_1781097662333",
      "type": "text",
      "label": "First name",
      "placeholder": "Enter first name",
      "required": false
    },
    {
      "id": "f_1781097662334",
      "type": "text",
      "label": "Last name",
      "placeholder": "Enter last name",
      "required": false
    },
    {
      "id": "f_1781097662335",
      "type": "email",
      "label": "Email Id",
      "placeholder": "Enter email-id",
      "required": false
    },
    {
      "id": "f_1781097662336",
      "type": "phone",
      "label": "Phone Number",
      "placeholder": "",
      "required": false
    }
  ]
}
```

---

## Project Structure

```text
app/
public/
resources/
routes/
```

Key files:

```text
resources/views/form.blade.php
public/js/form-builder.js
public/css/form-builder.css
```

---

## Author

Sudhir Sharma
Laravel Developer

