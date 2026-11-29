package com.kurashi.controller;

import com.kurashi.dto.RegisterRequest;
import com.kurashi.exception.DuplicateEmailException;
import com.kurashi.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;

    @GetMapping("/login")
    public String loginPage() {
        return "login";
    }

    @GetMapping("/register")
    public String registerPage() {
        return "register";
    }

    @PostMapping("/register")
    public String register(
            @Valid @ModelAttribute RegisterRequest request,
            BindingResult bindingResult,
            Model model,
            RedirectAttributes redirectAttributes
    ) {
        if (bindingResult.hasErrors()) {
            String message = bindingResult.getFieldErrors().stream()
                    .findFirst()
                    .map(err -> err.getDefaultMessage())
                    .orElse("入力内容を確認してください。");
            model.addAttribute("error", message);
            model.addAttribute("name", request.getName());
            model.addAttribute("email", request.getEmail());
            return "register";
        }

        try {
            userService.register(request.getName(), request.getEmail(), request.getPassword());
            redirectAttributes.addFlashAttribute("registered", true);
            return "redirect:/login";
        } catch (DuplicateEmailException e) {
            model.addAttribute("error", "このメールアドレスは既に登録されています。");
            model.addAttribute("name", request.getName());
            model.addAttribute("email", request.getEmail());
            return "register";
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("name", request.getName());
            model.addAttribute("email", request.getEmail());
            return "register";
        }
    }
}
