const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

/*
|--------------------------------------------------------------------------
| Mock Customer Data
|--------------------------------------------------------------------------
*/

const customers = {
  "ACC-88392": {
    account_id: "ACC-88392",
    customer_name: "Rahul Sharma",
    verification_codes: ["1234", "1995"],
    loan_type: "Personal Loan",
    overdue_amount: 8499,
    days_past_due: 12,
    due_date: "2026-07-31"
  }
};

/*
|--------------------------------------------------------------------------
| Call State
|--------------------------------------------------------------------------
|
| In-memory state for this assessment.
| Production systems would use a persistent datastore.
|
*/

const callStates = new Map();

/*
|--------------------------------------------------------------------------
| Get / Create Call State
|--------------------------------------------------------------------------
*/

function getCallState(callId) {
  if (!callStates.has(callId)) {
    callStates.set(callId, {
      state: "INIT",
      authenticated: false,
      account_id: null,
      disposition: null
    });
  }

  return callStates.get(callId);
}

/*
|--------------------------------------------------------------------------
| Extract Vapi Tool Calls
|--------------------------------------------------------------------------
*/

function getToolCalls(body) {
  if (
    body &&
    body.message &&
    body.message.type === "tool-calls"
  ) {
    return body.message.toolCalls || [];
  }

  return [];
}

/*
|--------------------------------------------------------------------------
| Parse Tool Arguments
|--------------------------------------------------------------------------
*/

function parseArguments(toolCall) {
  const rawArguments =
    toolCall.function?.arguments || {};

  if (typeof rawArguments === "object") {
    return rawArguments;
  }

  try {
    return JSON.parse(rawArguments);
  } catch (error) {
    return {};
  }
}

/*
|--------------------------------------------------------------------------
| Health Check
|--------------------------------------------------------------------------
*/

app.get("/", (req, res) => {
  res.status(200).json({
    service: "Kapture Maya Collections Voicebot",
    status: "running",
    version: "1.0.0"
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    timestamp: new Date().toISOString()
  });
});

/*
|--------------------------------------------------------------------------
| Vapi Webhook
|--------------------------------------------------------------------------
*/

app.post("/webhook", (req, res) => {
  try {
    const body = req.body;

    console.log("\n================================");
    console.log("VAPI WEBHOOK REQUEST");
    console.log("================================");

    console.log(JSON.stringify(body, null, 2));

    const toolCalls = getToolCalls(body);

    /*
    |--------------------------------------------------------------------------
    | Handle non-tool Vapi events
    |--------------------------------------------------------------------------
    */

    if (toolCalls.length === 0) {
      return res.status(200).json({
        status: "acknowledged"
      });
    }

    /*
    |--------------------------------------------------------------------------
    | Identify Call
    |--------------------------------------------------------------------------
    */

    const callId =
      body.call?.id ||
      body.message?.call?.id ||
      "demo-call";

    const callState = getCallState(callId);

    const results = [];

    /*
    |--------------------------------------------------------------------------
    | Process Tool Calls
    |--------------------------------------------------------------------------
    */

    for (const toolCall of toolCalls) {
      const toolName = toolCall.function?.name;
      const args = parseArguments(toolCall);
      const toolCallId = toolCall.id;

      console.log("\n--------------------------------");
      console.log("Tool:", toolName);
      console.log("Arguments:", args);
      console.log("Current State:", callState.state);
      console.log("--------------------------------");

      let result;

      /*
      ========================================================================
      1. VERIFY CUSTOMER
      ========================================================================
      */

      if (toolName === "verify_customer") {
        const accountId = args.account_id;
        const verificationCode =
          String(args.verification_code || "").trim();

        const customer = customers[accountId];

        if (!customer) {
          callState.state = "AUTH_PENDING";
          callState.authenticated = false;

          result = {
            verified: false,
            reason: "ACCOUNT_NOT_FOUND",
            message: "Customer account could not be found."
          };
        } else if (
          customer.verification_codes.includes(
            verificationCode
          )
        ) {
          callState.state = "AUTHENTICATED";
          callState.authenticated = true;
          callState.account_id = accountId;

          result = {
            verified: true,
            message: "Identity verified successfully."
          };
        } else {
          callState.state = "AUTH_PENDING";
          callState.authenticated = false;

          result = {
            verified: false,
            message:
              "Verification failed. Incorrect verification details."
          };
        }
      }

      /*
      ========================================================================
      2. GET ACCOUNT DETAILS
      ========================================================================
      */

      else if (toolName === "get_account_details") {
        /*
        IMPORTANT:
        Never return debt information before authentication.
        */

        if (!callState.authenticated) {
          result = {
            success: false,
            error: "AUTHENTICATION_REQUIRED",
            message:
              "Account details cannot be disclosed before customer verification."
          };
        } else {
          const customer =
            customers[callState.account_id];

          if (!customer) {
            result = {
              success: false,
              error: "ACCOUNT_NOT_FOUND"
            };
          } else {
            callState.state = "NEGOTIATION";

            result = {
              success: true,
              customer_name: customer.customer_name,
              loan_type: customer.loan_type,
              overdue_amount: customer.overdue_amount,
              days_past_due: customer.days_past_due,
              due_date: customer.due_date
            };
          }
        }
      }

      /*
      ========================================================================
      3. LOG PROMISE TO PAY
      ========================================================================
      */

      else if (toolName === "log_promise_to_pay") {
        if (!callState.authenticated) {
          result = {
            success: false,
            error: "AUTHENTICATION_REQUIRED",
            message:
              "Customer must be verified before creating a PTP."
          };
        } else {
          const amount = Number(args.amount);

          if (!args.ptp_date || !amount || amount <= 0) {
            result = {
              success: false,
              error: "INVALID_PTP_DATA",
              message:
                "Valid payment date and amount are required."
            };
          } else {
            const ptpId =
              "PTP-" +
              Math.floor(
                1000 + Math.random() * 9000
              );

            callState.state = "PTP_COLLECTED";

            result = {
              success: true,
              ptp_id: ptpId,
              account_id: callState.account_id,
              confirmed_date: args.ptp_date,
              amount: amount
            };
          }
        }
      }

      /*
      ========================================================================
      4. SEND PAYMENT LINK
      ========================================================================
      */

      else if (toolName === "send_payment_link") {
        if (!callState.authenticated) {
          result = {
            success: false,
            error: "AUTHENTICATION_REQUIRED",
            message:
              "Customer must be verified before sending a payment link."
          };
        } else {
          const channel =
            args.channel || "SMS";

          result = {
            success: true,
            channel: channel,
            link_sent: true,
            message:
              `Mock payment link sent successfully via ${channel}.`
          };
        }
      }

      /*
      ========================================================================
      5. ESCALATE TO AGENT
      ========================================================================
      */

      else if (toolName === "escalate_to_agent") {
        callState.state = "ESCALATED";

        const escalationId =
          "ESC-" +
          Math.floor(
            1000 + Math.random() * 9000
          );

        result = {
          success: true,
          escalation_id: escalationId,
          reason:
            args.reason || "CUSTOMER_REQUEST",
          message:
            "Request escalated to a human agent."
        };
      }

      /*
      ========================================================================
      6. MARK DISPOSITION
      ========================================================================
      */

      else if (toolName === "mark_disposition") {
        const allowedStatuses = [
          "PTP_AGREED",
          "ALREADY_PAID",
          "DISPUTED",
          "HARDSHIP_ESCALATED",
          "WRONG_PERSON",
          "DO_NOT_CALL",
          "NO_RESPONSE"
        ];

        const status = args.status;

        if (!allowedStatuses.includes(status)) {
          result = {
            success: false,
            error: "INVALID_DISPOSITION"
          };
        } else {
          callState.disposition = status;
          callState.state = "CALL_ENDED";

          result = {
            success: true,
            disposition_logged: status,
            notes: args.notes || "",
            timestamp: new Date().toISOString()
          };
        }
      }

      /*
      ========================================================================
      UNKNOWN TOOL
      ========================================================================
      */

      else {
        result = {
          success: false,
          error: "UNKNOWN_TOOL",
          message:
            `Tool '${toolName}' is not implemented.`
        };
      }

      /*
      |--------------------------------------------------------------------------
      | Add Vapi Tool Result
      |--------------------------------------------------------------------------
      */

      results.push({
        toolCallId: toolCallId,
        result: JSON.stringify(result)
      });

      console.log("Result:", result);
    }

    /*
    |--------------------------------------------------------------------------
    | Return Vapi Response
    |--------------------------------------------------------------------------
    */

    return res.status(200).json({
      results: results
    });

  } catch (error) {
    console.error("Webhook Error:", error);

    return res.status(500).json({
      success: false,
      error: "INTERNAL_SERVER_ERROR"
    });
  }
});

/*
|--------------------------------------------------------------------------
| Start Server
|--------------------------------------------------------------------------
*/

app.listen(PORT, "0.0.0.0", () => {
  console.log("----------------------------------------");
  console.log("Kapture Maya Collections Voicebot");
  console.log("----------------------------------------");
  console.log(`Server running on port ${PORT}`);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log(`Webhook: http://localhost:${PORT}/webhook`);
});