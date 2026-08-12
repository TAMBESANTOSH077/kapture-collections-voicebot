# Kapture Maya Collections Voicebot

AI-powered voice collections assistant built for the Kapture Finance collections assessment.

Maya is designed to handle customer payment conversations through a voice interface while supporting identity verification, account information retrieval, payment commitments, payment-link requests, dispute handling, hardship escalation, and disposition logging.

## Demo

Live Application:

https://YOUR-RENDER-URL.onrender.com

Health Check:

https://YOUR-RENDER-URL.onrender.com/health

> Replace `YOUR-RENDER-URL` with the actual Render URL after deployment.

## Features

- AI voice-based customer interaction
- Customer identity verification
- Account and loan information retrieval
- Overdue amount and payment-status handling
- Promise-to-pay recording
- Payment-link requests
- Customer dispute handling
- Financial-hardship escalation
- Human-agent escalation
- Collection disposition logging
- REST webhook integration
- Production deployment with Render

## Architecture

```text
Customer
   |
   v
Web Browser
   |
   v
Maya Voice Assistant
(Vapi)
   |
   v
Tool Calling
   |
   v
Node.js + Express Backend
   |
   v
Webhook /webhook
   |
   +----------------------+
   |                      |
   v                      v
Customer Verification   Collection Tools
   |                      |
   +----------+-----------+
              |
              v
          Tool Result
              |
              v
          Vapi / Maya
              |
              v
        Voice Response
