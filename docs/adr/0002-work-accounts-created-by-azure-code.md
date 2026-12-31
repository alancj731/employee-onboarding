# Work Accounts are created by Azure code

An Azure Function creates each Work Account through Microsoft Graph, using its
own managed identity, after the manager approves the Onboarding Plan. This keeps
the limits in code we can test: accounts only on the organization's
`onmicrosoft.com` domain, tagged as demo accounts, and never given admin roles.

The initial password is random and must be changed at first sign-in. It is
emailed separately from the username, never stored in the database, and hidden
from Power Automate's run history.

## Considered Options

- **Power Automate's built-in Microsoft Entra ID connector**: less code, but it
  acts through a person's admin sign-in, and the limits above would be spread
  across flow steps that are hard to test.
- **Temporary Access Pass instead of an emailed password**: safer, and the right
  choice for a real company, but listed as needing an Entra ID P1 licence.
- **Simulated account creation**: no risk to the live organization, but it
  leaves out the most convincing part of the demo.

## Consequences

The Function's identity holds one Microsoft Graph permission, `User.Create`. It
can't read, change or delete users, or assign roles. The broader
`User.ReadWrite.All` is not needed.

Because the code can't look up existing users, it finds out that a username is
taken when Microsoft Graph refuses it. It then tries again with a number, such
as `maria.lopez2`.

The domain and the demo tag are enforced by our code, not by Microsoft, so a
cleanup script removes the permission and deletes the demo accounts after
recording. The script runs under an admin's own sign-in.

The flow must not retry the call. If an answer is lost, the account may already
exist, and a retry would create a second one. IT gets a task to check instead.

The password email stays in the sender's Sent Items. The password in it stops
working at the first sign-in, but until then it is a readable copy.
