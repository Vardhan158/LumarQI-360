export function confirmAdminAction(action, entity = 'this record') {
  const messages = {
    suspend: `Suspend ${entity}? The account will lose access until it is reactivated.`,
    reactivate: `Reactivate ${entity}? The account will regain access.`,
    approve: `Approve ${entity}? This decision will be recorded in the audit log.`,
    reject: `Reject ${entity}? Make sure a reason is recorded.`,
  };
  return window.confirm(messages[action] || `Continue with this action for ${entity}?`);
}
