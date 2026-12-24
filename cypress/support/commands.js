const apiUrl = Cypress.env('apiUrl');

// Sign in through the login page
Cypress.Commands.add('login', (email, password) => {
    cy.visit('/login');
    cy.get('#login-email').clear().type(email);
    cy.get('#login-password').clear().type(password, { log: false });
    cy.get('form').contains('button', 'Sign in').click();
});

// Get an admin token for setting up test data through the API
Cypress.Commands.add('adminToken', () => {
    return cy.fixture('users').then(({ admin }) =>
        cy.request('POST', `${apiUrl}/login`, { email: admin.email, password: admin.password })
            .then(({ body }) => body.token));
});

// Create the student from the users fixture if needed, approve them, and yield their user ID
Cypress.Commands.add('ensureStudent', () => {
    return cy.fixture('users').then(({ validUser }) => {
        const credentials = { email: validUser.email, password: validUser.password };
        const signIn = () => cy.request({ method: 'POST', url: `${apiUrl}/login`, body: credentials, failOnStatusCode: false });

        return signIn().then(({ status }) => {
            if (status === 200) return;
            // "Already exists" is fine here: the account may just be waiting for approval
            cy.request({
                method: 'POST',
                url: `${apiUrl}/register`,
                body: { ...validUser, sbuId: String(validUser.sbuId) },
                failOnStatusCode: false
            });
            cy.adminToken().then((token) => {
                const headers = { Authorization: `Bearer ${token}` };
                cy.request({ url: `${apiUrl}/admin/pending-users`, headers }).then(({ body }) => {
                    const user = (body.users || body).find(item => item.email === validUser.email);
                    cy.request({ method: 'PUT', url: `${apiUrl}/admin/approve-user/${user._id}`, headers });
                });
            });
        }).then(() => signIn()).then(({ body }) => body.user.id || body.user._id);
    });
});
