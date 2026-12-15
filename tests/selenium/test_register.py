import os
import time
import unittest
import requests
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

FRONT_URL = os.environ.get("FRONT_URL", "https://registration-test-49hl.netlify.app").rstrip("/")
BACKEND_URL = os.environ.get("BACKEND_URL", "https://registration-test-rvz2.onrender.com").rstrip("/")
HEADLESS = os.environ.get("HEADLESS", "false").lower() == "true"
WAIT_TIMEOUT = 20


class TestRegistrationFlow(unittest.TestCase):
    """Automated Selenium test suite for Registration Test System (register.html)."""

    registered_email = None
    registered_password = "Password123"
    app_version = "v1"

    @classmethod
    def setUpClass(cls):
        # 1. Wake up Render Free backend before hitting Netlify proxy (avoids cold-start 502/504)
        print(f"\n[SETUP] Waking up backend: {BACKEND_URL}/health ...")
        health = requests.get(f"{BACKEND_URL}/health", timeout=90)
        if health.status_code != 200:
            raise RuntimeError(f"Backend /health returned HTTP {health.status_code}")

        cfg = requests.get(f"{BACKEND_URL}/api/v1/config", timeout=30).json()
        cls.app_version = cfg.get("version", "v1")
        print(f"[SETUP] Backend healthy! Detected APP_VERSION={cls.app_version}")

        # 2. Launch Chrome via Selenium Manager (no manual chromedriver download required)
        options = Options()
        if HEADLESS:
            options.add_argument("--headless=new")
        options.add_argument("--window-size=1280,900")
        options.add_argument("--disable-gpu")
        cls.driver = webdriver.Chrome(options=options)
        cls.wait = WebDriverWait(cls.driver, WAIT_TIMEOUT)

    @classmethod
    def tearDownClass(cls):
        if getattr(cls, "driver", None):
            cls.driver.quit()

    def open_register_page(self, query=""):
        self.driver.get(f"{FRONT_URL}/register.html{query}")
        # Wait until /api/v1/config finishes loading version text
        self.wait.until(
            lambda d: "Phiên bản: …" not in d.find_element(By.CSS_SELECTOR, '[data-testid="app-version"]').text
        )

    def fill_register_form(
        self,
        role=None,
        full_name="Nguyen Van Test",
        email="",
        password="Password123",
        confirm_password="Password123",
        accept_terms=True,
    ):
        if role == "freelancer":
            self.driver.find_element(By.CSS_SELECTOR, '[data-testid="role-option-freelancer"]').click()
        elif role == "user":
            self.driver.find_element(By.CSS_SELECTOR, '[data-testid="role-option-user"]').click()

        full_name_el = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-fullName"]')
        full_name_el.clear()
        full_name_el.send_keys(full_name)

        email_el = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-email"]')
        email_el.clear()
        email_el.send_keys(email)

        pass_el = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-password"]')
        pass_el.clear()
        pass_el.send_keys(password)

        confirm_el = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-confirmPassword"]')
        confirm_el.clear()
        confirm_el.send_keys(confirm_password)

        terms_el = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-acceptTerms"]')
        if accept_terms and not terms_el.is_selected():
            terms_el.click()
        elif not accept_terms and terms_el.is_selected():
            terms_el.click()

    def submit_register(self):
        btn = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="register-submit-btn"]')
        btn.click()

    def unique_email(self, prefix):
        return f"{prefix}.{int(time.time() * 1000)}@example.com"

    # --- UI & Validation Test Cases ---

    def test_01_unchecked_terms_shows_error_on_submit(self):
        """Submit button is enabled; submitting without accepting terms shows error under acceptTerms."""
        self.open_register_page()
        submit_btn = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="register-submit-btn"]')
        self.assertTrue(submit_btn.is_enabled(), "Nút Đăng ký phải luôn bấm được")

        self.fill_register_form(role="user", email=self.unique_email("noterms"), accept_terms=False)
        self.submit_register()

        err = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="error-acceptTerms"]').text
        self.assertIn("điều khoản", err.lower())

    def test_02_password_toggle_visibility(self):
        """Show/Hide password button switches input type between password and text."""
        self.open_register_page()
        pass_el = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-password"]')
        toggle_btn = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="toggle-password-btn"]')

        self.assertEqual(pass_el.get_attribute("type"), "password")
        toggle_btn.click()
        self.assertEqual(pass_el.get_attribute("type"), "text")
        toggle_btn.click()
        self.assertEqual(pass_el.get_attribute("type"), "password")

    def test_03_missing_role_shows_error(self):
        """Submitting without choosing role shows error under role field."""
        self.open_register_page()
        self.fill_register_form(role=None, email=self.unique_email("norole"))
        self.submit_register()

        err = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="error-role"]').text
        self.assertIn("vai trò", err.lower())

    def test_04_tc02_empty_fullname_shows_error(self):
        """TC02: Empty fullName shows validation error."""
        self.open_register_page()
        self.fill_register_form(role="freelancer", full_name="   ", email=self.unique_email("tc02"))
        self.submit_register()

        err = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="error-fullName"]').text
        self.assertIn("không được để trống", err.lower())

    def test_05_tc03_invalid_email_shows_error(self):
        """TC03: Invalid email format shows validation error."""
        self.open_register_page()
        self.fill_register_form(role="user", email="invalid-email-format")
        self.submit_register()

        err = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="error-email"]').text
        self.assertIn("định dạng", err.lower())

    def test_06_tc05_password_mismatch_shows_error(self):
        """TC05: Mismatched confirmPassword shows validation error."""
        self.open_register_page()
        self.fill_register_form(
            role="user",
            email=self.unique_email("tc05"),
            password="Password123",
            confirm_password="Password999",
        )
        self.submit_register()

        err = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="error-confirmPassword"]').text
        self.assertIn("không khớp", err.lower())

    def test_07_tc06_short_password_shows_error(self):
        """TC06: Password shorter than 8 chars shows validation error."""
        self.open_register_page()
        self.fill_register_form(
            role="user",
            email=self.unique_email("tc06"),
            password="Pass123",
            confirm_password="Pass123",
        )
        self.submit_register()

        err = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="error-password"]').text
        self.assertIn("8 ký tự", err.lower())

    # --- Backend Integration Test Cases ---

    def test_08_tc01_tc07_register_freelancer_valid(self):
        """TC01 & TC07: Register valid Freelancer -> success alert & redirect."""
        self.open_register_page()
        email = self.unique_email("freelancer")
        self.__class__.registered_email = email

        self.fill_register_form(
            role="freelancer",
            full_name="Nguyen Van Freelancer",
            email=email,
            password=self.registered_password,
            confirm_password=self.registered_password,
        )
        self.submit_register()

        expected_target = "login.html" if self.app_version == "v1" else "verify-otp.html"
        self.wait.until(EC.url_contains(expected_target))
        self.assertIn(expected_target, self.driver.current_url)

    def test_09_tc08_register_user_via_query_role(self):
        """TC08: Opening register.html?role=user pre-selects User and registers successfully."""
        self.open_register_page("?role=user")
        user_radio = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-role-user"]')
        self.assertTrue(user_radio.is_selected(), "Query ?role=user phải chọn sẵn vai trò User")

        email = self.unique_email("client")
        self.fill_register_form(
            role=None,  # Already pre-selected by ?role=user
            full_name="Tran Thi User",
            email=email,
            password=self.registered_password,
            confirm_password=self.registered_password,
        )
        self.submit_register()

        expected_target = "login.html" if self.app_version == "v1" else "verify-otp.html"
        self.wait.until(EC.url_contains(expected_target))
        self.assertIn(expected_target, self.driver.current_url)

    def test_10_tc04_duplicate_email_returns_409(self):
        """TC04: Re-registering an already registered email shows duplicate error."""
        self.assertIsNotNone(self.registered_email, "Cần chạy test_08 trước để có email đã đăng ký")
        if self.app_version != "v1":
            self.skipTest("Ở v2/v3 tài khoản chưa verify vẫn ở trạng thái pending; TC04 áp dụng sau khi verify.")

        self.open_register_page()
        self.fill_register_form(
            role="freelancer",
            full_name="Duplicate Test",
            email=self.registered_email,
            password=self.registered_password,
            confirm_password=self.registered_password,
        )
        self.submit_register()

        alert_el = self.wait.until(
            EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="form-alert"]'))
        )
        self.assertIn("đã được sử dụng", alert_el.text.lower())

    def test_11_tc18_v1_login_immediately_after_register(self):
        """TC18 (v1): Newly registered Freelancer can log in immediately and view Dashboard."""
        if self.app_version != "v1":
            self.skipTest("Chỉ chạy tự động ở APP_VERSION=v1 (không OTP).")
        self.assertIsNotNone(self.registered_email)

        self.driver.get(f"{FRONT_URL}/login.html")
        self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-email"]').send_keys(self.registered_email)
        self.driver.find_element(By.CSS_SELECTOR, '[data-testid="input-password"]').send_keys(self.registered_password)
        self.driver.find_element(By.CSS_SELECTOR, '[data-testid="login-submit-btn"]').click()

        self.wait.until(EC.url_contains("dashboard.html"))
        self.wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="dashboard-content"]')))

        displayed_email = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="user-email"]').text
        displayed_role = self.driver.find_element(By.CSS_SELECTOR, '[data-testid="user-role"]').text
        self.assertEqual(displayed_email, self.registered_email)
        self.assertEqual(displayed_role, "Freelancer")


if __name__ == "__main__":
    unittest.main(verbosity=2)
