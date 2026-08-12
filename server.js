const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Serve frontend files
app.use(express.static(__dirname));

// Website
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "Kapture Maya Collections Voicebot",
    timestamp: new Date().toISOString()
  });
});

// Vapi webhook
app.post("/webhook", (req, res) => {
  console.log("Vapi webhook received:");
  console.log(JSON.stringify(req.body, null, 2));

  const toolCalls =
    req.body?.message?.toolCalls ||
    req.body?.message?.toolCallList ||
    [];

  const results = toolCalls.map((toolCall) => {
    const name = toolCall.function?.name;
    const args = toolCall.function?.arguments || {};

    console.log("Tool:", name);
    console.log("Arguments:", args);

    let result;

    switch (name) {
      case "verify_customer":
        result = {
          verified: true,
          message: "Identity verified successfully."
        };
        break;

      case "get_account_details":
        result = {
          success: true,
          customer_name: "Rahul Sharma",
          loan_type: "Personal Loan",
          overdue_amount: 8499,
          days_past_due: 12,
          due_date: "2026-07-31"
        };
        break;

      case "log_promise_to_pay":
        result = {
          success: true,
          disposition_logged: "PTP_AGREED",
          message: "Promise to pay recorded successfully."
        };
        break;

      case "send_payment_link":
        result = {
          success: true,
          link_sent: true,
          message: "Payment link sent successfully."
        };
        break;

      case "escalate_to_agent":
        result = {
          success: true,
          escalated: true,
          message: "Customer has been escalated to a human agent."
        };
        break;

      case "mark_disposition":
        result = {
          success: true,
          disposition_logged: args.status || "NO_RESPONSE",
          message: "Disposition recorded successfully."
        };
        break;

      default:
        result = {
          success: false,
          error: `Unknown tool: ${name}`
        };
    }

    return {
      toolCallId: toolCall.id,
      result: JSON.stringify(result)
    };
  });

  res.json({
    results
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({
    error: "Not Found",
    path: req.originalUrl
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("----------------------------------------");
  console.log("Kapture Maya Collections Voicebot");
  console.log("----------------------------------------");
  console.log(`Server running on port ${PORT}`);
  console.log(`Website: http://localhost:${PORT}/`);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log(`Webhook: http://localhost:${PORT}/webhook`);
});