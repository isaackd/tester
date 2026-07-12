<script lang="ts">
</script>

<svelte:head>
	<title>Privacy Policy | Protomass 3D</title>
	<meta
		name="description"
		content="Privacy policy for Protomass 3D, including how we handle user data and uploaded 3D model files."
	/>
</svelte:head>

<section class="policy-page full-bleed">
	<div class="policy-container">
		<p class="eyebrow">Privacy Policy</p>

		<h1>Privacy Policy</h1>

		<p class="intro">
			We respect your privacy and keep things simple. This Privacy Policy explains what
			information we collect, how we use it, how we handle uploaded 3D model files, and how
			Google Sign-In works within Protomass 3D.
		</p>

		<div class="policy-content">
			<h2>1. Information We Collect</h2>
			<p>
				When you use Protomass 3D, we may collect information such as:
			</p>
			<ul>
				<li>Your name and email address</li>
				<li>Order and billing information</li>
				<li>Information you provide when contacting us for support</li>
				<li>3D model files that you upload (such as STL, OBJ, STEP, STP, or 3MF)</li>
			</ul>

			<h3>Google Sign-In</h3>
			<p>
				If you choose to sign in using your Google account, we use Google OAuth to
				authenticate your identity.
			</p>
			<p>With your permission, we may receive the following information from your Google account:</p>
			<ul>
				<li>Your name</li>
				<li>Your email address</li>
				<li>Your Google account profile picture (if available)</li>
				<li>A unique Google account identifier used to authenticate your account</li>
			</ul>
			<p>We only request the information necessary to create and manage your account.</p>
			<p>
				We do <strong>not</strong> access your Gmail, Google Drive, Google Photos, Contacts,
				Calendar, or any other Google data unless we explicitly request additional permission
				and explain why it is needed.
			</p>

			<h2>2. How We Use Your Information</h2>
			<p>We use your information only to:</p>
			<ul>
				<li>Create and manage your account</li>
				<li>Authenticate you when you sign in</li>
				<li>Provide instant quotes and process orders</li>
				<li>Respond to questions or support requests</li>
				<li>Improve the website and user experience</li>
				<li>Communicate with you regarding your orders or account</li>
			</ul>
			<p>We do not use your Google account information for advertising purposes.</p>

			<h2>3. Uploaded Files (Important)</h2>
			<p>
				When you upload a 3D model file (such as STL, OBJ, STEP, STP, or 3MF), the file is
				used only to:
			</p>
			<ul>
				<li>Analyze geometry and generate a quote</li>
				<li>Prepare and complete your print order</li>
			</ul>

			<p>
				Your uploaded files are treated as private. We do not sell, share, or publicly display your
				models.
			</p>

			<p>
				Files may be temporarily stored on our systems to provide quotes, process orders, and
				fulfill printing services. We take reasonable steps to protect these files from
				unauthorized access.
			</p>

			<h2>4. Data Sharing</h2>
			<p>
				We do not sell your personal information or uploaded files.
			</p>
			<p>
				We may share limited information with trusted service providers only as necessary to
				operate our business, including:
			</p>
			<ul>
				<li>Payment processors</li>
				<li>Shipping providers</li>
				<li>Secure cloud hosting providers</li>
			</ul>
			<p>
				If you use Google Sign-In, your Google account information is used solely for
				authentication and account management. We do not share Google user data with third
				parties except as necessary to provide the service, comply with applicable law, or
				with your explicit consent.
			</p>

			<h2>5. Data Retention</h2>
			<p>
				We retain your information only for as long as necessary to:
			</p>
			<ul>
				<li>Provide our services</li>
				<li>Maintain your account</li>
				<li>Process and fulfill orders</li>
				<li>Comply with legal and operational requirements</li>
			</ul>
			<p>
				If you delete your account or request deletion of your personal data, we will remove
				or anonymize your information unless we are required to retain it by law.
			</p>

			<h2>6. Security</h2>
			<p>
				We take reasonable administrative, technical, and organizational measures to protect
				your personal information and uploaded files.
			</p>
			<p>
				While we strive to safeguard your data, no method of transmission or electronic
				storage is completely secure, and we cannot guarantee absolute security.
			</p>

			<h2>7. Your Choices and Rights</h2>
			<p>
				You may:
			</p>
			<ul>
				<li>Request access to the personal information we hold about you</li>
				<li>Request correction or deletion of your personal information</li>
				<li>
					Disconnect your Google account from Protomass 3D at any time through your Google
					Account settings or by contacting us
				</li>
			</ul>
			<p>
				If you revoke Google Sign-In access, you may no longer be able to use Google
				authentication to access your account unless another sign-in method is available.
			</p>

			<h2>8. Updates</h2>
			<p>
				We may update this Privacy Policy from time to time. Any changes will be posted on
				this page with the updated effective date.
			</p>

			<h2>9. Contact</h2>
			<p>
				If you have questions about this Privacy Policy, your personal information, or how
				your data is handled, please contact us.
			</p>
		</div>
	</div>
</section>

<style>
	.policy-page {
		width: 100%;
		padding: 5.5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.1), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.policy-container {
		max-width: 48rem;
		margin: 0 auto;
	}

	.eyebrow {
		margin: 0 0 0.75rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		color: #08081f;
		font-size: clamp(2.5rem, 6vw, 4rem);
		line-height: 1;
		font-weight: 900;
		letter-spacing: -0.06em;
	}

	.intro {
		margin: 1.25rem 0 2.5rem;
		color: #475569;
		font-size: 1.05rem;
		line-height: 1.7;
	}

	.policy-content h2 {
		margin: 2rem 0 0.5rem;
		font-size: 1.2rem;
		font-weight: 850;
		letter-spacing: -0.02em;
		color: #0f172a;
	}

	.policy-content h3 {
		margin: 1.5rem 0 0.5rem;
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: #0f172a;
	}

	.policy-content p {
		margin: 0.5rem 0 0;
		color: #64748b;
		font-size: 0.95rem;
		line-height: 1.7;
	}

	ul {
		margin: 0.75rem 0 0;
		padding-left: 1.2rem;
		color: #64748b;
		font-size: 0.95rem;
		line-height: 1.7;
	}

	li {
		margin-bottom: 0.3rem;
	}

	@media (max-width: 640px) {
		.policy-page {
			padding: 4.5rem 1.25rem;
		}
	}
</style>
